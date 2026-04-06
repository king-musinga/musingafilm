import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, FolderTree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { toast } from "sonner";

interface Category {
  id: string;
  name: string;
  count: number;
}

const categoryIcons: Record<string, string> = {
  action: "⚡",
  comedy: "😂",
  drama: "🎭",
  "sci-fi": "🚀",
  horror: "👻",
  romance: "💕",
  thriller: "🔪",
  documentary: "📹",
  animation: "🎨",
  fantasy: "🧙",
  mystery: "🔍",
  adventure: "🗺️",
  crime: "🚔",
  family: "👨‍👩‍👧‍👦",
  musical: "🎵",
  war: "⚔️",
  western: "🤠",
  default: "📁",
};

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setIsLoading(true);
      const data = await api.getCategories();
      setCategories(data);
    } catch (error: any) {
      toast.error("Failed to load categories");
      console.error("Categories fetch error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getCategoryIcon = (categoryName: string) => {
    const lowerName = categoryName.toLowerCase();
    return categoryIcons[lowerName] || categoryIcons.default;
  };

  const openCreateDialog = () => {
    setDialogMode("create");
    setActiveCategory(null);
    setCategoryName("");
    setDialogOpen(true);
  };

  const handleEdit = (category: Category) => {
    setDialogMode("edit");
    setActiveCategory(category);
    setCategoryName(category.name);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const name = categoryName.trim();
    if (!name) {
      toast.error("Category name is required");
      return;
    }

    setIsSaving(true);
    try {
      if (dialogMode === "create") {
        await api.createCategory({ name });
        toast.success("Category added");
      } else {
        if (!activeCategory) {
          toast.error("No category selected");
          return;
        }
        await api.updateCategory(activeCategory.id, { name });
        toast.success("Category updated");
      }
      setDialogOpen(false);
      setActiveCategory(null);
      setCategoryName("");
      await fetchCategories();
    } catch (error: any) {
      toast.error(error?.message || "Failed to save category");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (category: Category) => {
    if (!confirm(`Are you sure you want to delete the "${category.name}" category?`)) return;
    
    try {
      setIsSaving(true);
      await api.deleteCategory(category.id);
      toast.success("Category deleted");
      await fetchCategories();
    } catch (error: any) {
      toast.error("Failed to delete category");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Categories</h1>
            <p className="text-muted-foreground mt-1">Organize your content</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Categories</h1>
          <p className="text-muted-foreground mt-1">Organize your content ({categories.length} categories)</p>
        </div>
        <Button onClick={openCreateDialog} className="bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-all">
          <Plus className="mr-2 h-4 w-4" />
          Add Category
        </Button>
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => {
        if (!open && isSaving) return;
        setDialogOpen(open);
        if (!open) {
          setActiveCategory(null);
          setCategoryName("");
          setDialogMode("create");
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogMode === "create" ? "Add Category" : "Edit Category"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="category-name">Name</Label>
            <Input
              id="category-name"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              placeholder="e.g. Action"
              disabled={isSaving}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>Cancel</Button>
            <Button onClick={handleSave} disabled={isSaving} className="bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-all">
              {isSaving ? "Saving..." : (dialogMode === "create" ? "Add" : "Save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {categories.length === 0 ? (
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FolderTree className="h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No Categories Found</h3>
            <p className="text-muted-foreground text-center mb-4">
              Categories will appear here once movies are added to your database.
            </p>
            <Button onClick={openCreateDialog} className="bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-all">
              <Plus className="mr-2 h-4 w-4" />
              Add First Category
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((category) => (
            <Card key={category.id} className="border-border/50 bg-card/50 backdrop-blur hover:shadow-lg transition-all duration-300 hover:translate-y-[-2px]">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center text-2xl">
                    {getCategoryIcon(category.name)}
                  </div>
                  <div>
                    <CardTitle className="text-xl">{category.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">{category.count} movies</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2 mt-4">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex-1 hover:bg-primary/10 hover:text-primary border-border"
                    onClick={() => handleEdit(category)}
                  >
                    <Edit className="mr-2 h-3 w-3" />
                    Edit
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex-1 hover:bg-destructive/10 hover:text-destructive border-border"
                    onClick={() => handleDelete(category)}
                  >
                    <Trash2 className="mr-2 h-3 w-3" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

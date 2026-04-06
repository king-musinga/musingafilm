import Swal, { type SweetAlertIcon } from "sweetalert2";

type ConfirmOptions = {
  title?: string;
  text?: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  icon?: SweetAlertIcon;
};

export async function confirmAction(options: ConfirmOptions = {}) {
  const result = await Swal.fire({
    title: options.title || "Are you sure?",
    text: options.text,
    icon: options.icon || "warning",
    showCancelButton: true,
    confirmButtonText: options.confirmButtonText || "Yes",
    cancelButtonText: options.cancelButtonText || "Cancel",
    reverseButtons: true,
    focusCancel: true,
  });

  return result.isConfirmed;
}

export function alertSuccess(title: string, text?: string) {
  return Swal.fire({
    icon: "success",
    title,
    text,
    timer: 1800,
    showConfirmButton: false,
  });
}

export function alertError(title: string, text?: string) {
  return Swal.fire({
    icon: "error",
    title,
    text,
  });
}

export function alertInfo(title: string, text?: string) {
  return Swal.fire({
    icon: "info",
    title,
    text,
  });
}

-- Direct SQL fix for file extension mismatches
-- This script updates incorrect .jpg extensions to .mp4 for video files

UPDATE movies 
SET poster_url = REPLACE(poster_url, '.jpg', '.mp4'),
    video_url = REPLACE(video_url, '.jpg', '.mp4')
WHERE poster_url LIKE '%.jpg' 
   OR video_url LIKE '%.jpg';

-- Verify the changes
SELECT 
    id, 
    title, 
    poster_url as old_poster,
    REPLACE(poster_url, '.jpg', '.mp4') as new_poster,
    video_url as old_video,
    REPLACE(video_url, '.jpg', '.mp4') as new_video
FROM movies 
WHERE poster_url LIKE '%.jpg' 
   OR video_url LIKE '%.jpg'
LIMIT 10;

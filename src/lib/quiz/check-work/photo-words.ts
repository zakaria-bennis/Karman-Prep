// What a student is told when a picture of their work could not be used, on the computer and on the phone
// that took the photo.
export const PHOTO_WORDS = {
  limit: "You have used today's handwriting checks. They start again tomorrow.",
  blank: "We couldn't read any math in this photo. Move closer and take it again.",
  away: "Karman can't check your work right now. Try again later.",
  error: "Your photo couldn't be read. Please take it again.",
  lost: "Your photo did not go through. Check your connection and try again.",
} as const;

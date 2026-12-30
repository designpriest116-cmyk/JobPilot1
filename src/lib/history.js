// Tidies work history or education rows and drops the ones left blank.
// `place` is the field naming the employer or institution.
export const cleanHistory = (rows, place) =>
  (rows || [])
    .map((row) =>
      Object.fromEntries(["title", place, "dates", "details"].map((key) => [key, String(row?.[key] || "").trim()])),
    )
    .filter((row) => row.title || row[place]);

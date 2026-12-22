// Upload your holdings file (S404, plan decision 10). Edited in place; git is the version. Standard 3d-world rule 38.
// The API answers codes and counts; these are the plain lines. "{n}" is a count, "{rows}" row numbers. No cell value, name,
// price or amount reaches any line (S404 plan decision 10).
export const uploadWords = {
  menu: "Menu",
  item: "Upload your holdings file",
  reading: "Reading your file.",
  /** One holding, then many (S404-AC1: "3 holdings read"). */
  readOne: "{n} holding read",
  readMany: "{n} holdings read",
  /** Added after the read line when rows with nothing held were left out (S404-AC5). */
  leftOutOne: "{n} row with zero skipped",
  leftOutMany: "{n} rows with zero skipped",
  /** "{date}" is the day of the last upload as stored, or noDate (S404-AC4). */
  sameFile: "Same file as your last upload: {date}",
  noDate: "date not stored",
  replaceAsk: "Replace your towers?",
  replaceYes: "Replace",
  replaceNo: "Keep my towers",
  refused: {
    empty: "The file is empty.",
    unknown_layout: "This file's layout is not one I know.",
    missing_field: "A row is missing a part.",
    not_a_number: "A quantity is not a number.",
    dot_in_number: "A quantity has a dot. Use a comma.",
    negative: "A quantity is below zero.",
    repeated_ticker: "A company is listed twice.",
    all_zero: "Every quantity is zero.",
    too_many_rows: "The file has too many rows.",
    too_big: "The file is too big.",
    not_a_file: "This is not a file I can read.",
    sample_mode: "Uploads are off in sample mode",
    failed: "No answer. Your towers are unchanged.",
  },
  /** Joined after a refusal that names rows. "{rows}" is row numbers only. */
  rowsOne: "Check row {rows}.",
  rowsMany: "Check rows {rows}.",
  nothingStored: "Nothing was stored.",
} as const;

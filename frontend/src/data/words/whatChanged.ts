// The "What changed?" card (S105, plan decision 10). Edited in place; git is the version.
// "{was}" and "{now}" are mood names below; "{weekday}" is the last look's UTC weekday; "{value}" is one of
// the wall or returns-record words below, never the server's raw text.
// No price, no amount, no move in percent, no count (S105-AC5, S105-AC8).
export const whatChangedWords = {
  question: "He was {was} on {weekday}. Now he's {now}. What changed?",
  answers: {
    price: "Only the price",
    business: "The business",
    fog: "Can't tell yet",
  },
  close: "Close",
  moods: {
    gloomy: "Gloomy",
    glum: "Glum",
    cheery: "Cheery",
    giddy: "Giddy",
  },
  weekdays: {
    sunday: "Sunday",
    monday: "Monday",
    tuesday: "Tuesday",
    wednesday: "Wednesday",
    thursday: "Thursday",
    friday: "Friday",
    saturday: "Saturday",
  },
  caught: "Caught it: {what}",
  missed: "Missed: {what}",
  what: {
    price: "only the price moved.",
    fog: "too foggy to tell.",
    same: "its walls are the same as {weekday}.",
    wall: "its walls went {value}.",
    returnsRecord: "its returns record went {value}.",
    newReport: "a new report landed.",
    thesisFlag: "its thesis flag is not what it was.",
    newAnalysis: "a new analysis landed.",
    intoFog: {
      wall: "its walls went into fog.",
      returnsRecord: "its returns record went into fog.",
      statementDate: "its report date went into fog.",
      thesisFlag: "its thesis flag went into fog.",
      analysisDate: "its analysis date went into fog.",
    },
    otherWord: {
      wall: "its walls are not what they were.",
      returnsRecord: "its returns record is not what it was.",
    },
  },
  // The frame's words a line may name; any other word gets the "otherWord" line, never the raw text.
  walls: {
    basalt: "basalt",
    granite: "granite",
    brick: "brick",
    timber: "timber",
    rotted: "rotted",
  },
  returnsTiers: {
    strong: "Strong",
    mixed: "Mixed",
    thin: "Thin",
  },
} as const;

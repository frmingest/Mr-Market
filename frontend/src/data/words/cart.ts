// Mr Market's cart (S101 rev 3, plan decision 2). Edited in place; git is the version. Standard 3d-world rule 38.
// "{price}" is the world answer's amount and currency as stored, never formatted or computed in the browser.
// His spoken text for a screen reader is S501's (data/words/mood.ts); these are his shouted lines.
export const cartWords = {
  name: "Mr Market",
  weighIt: "Weigh it",
  letHimTalk: "Let him talk",
  shout: {
    gloomy: "Doom! Gloom! {price} a piece!",
    glum: "Meh. {price} a piece.",
    cheery: "Lovely day! {price} a piece!",
    giddy: "Whee! {price} a piece!",
    masked: "A price? {price}. Its worth? Who knows!",
    maskedNoPrice: "Its worth? Who knows!",
    asleep: "Zzz. Back soon.",
  },
  empty: "No towers to price yet",
  unreachable: "Couldn't reach the market today.",
  // The worth panel and "Mr Market, plain" (AC5). "{date}" is the answer's date as stored.
  weigh: {
    title: "Weigh his price",
    plainTitle: "Mr Market, plain",
    price: "Price: {price}, on {date}",
    worth: "Worth guesses: low {low}, middle {middle}, high {high} {currency}, on {date}",
    noPrice: "Price: {reason}",
    noWorth: "Worth guesses: {reason}",
    noDate: "date not stored",
    noReason: "not known",
  },
} as const;

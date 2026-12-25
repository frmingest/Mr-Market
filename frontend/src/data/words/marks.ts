// The raven's and the returns record's lines (S112, plan decision 11). Edited in place; git is the version.
// "{day}" is a day, "{good}", "{years}" and "{hurdle}" the server's own numbers, "{rule}" the rule's version.
export const marksWords = {
  raven: "New yearly report, published {day}",
  record: "Returns record (proxy): {good} of {years} years at {hurdle} or better",
  unknown: "Returns record: not known",
  bank: "No returns record for a bank",
  fund: "No returns record for a fund",
  /** Why a record is not known: the server's word, said plainly. A bank and a fund have their own line above. */
  reasons: {
    no_report: "No yearly report is read.",
    too_old: "The newest report is too old.",
    newest_unclear: "The newest report's currency is unclear.",
    class_unknown: "Not known whether it is a bank.",
    too_few_years: "Under five years of reports.",
    year_missing_or_twice: "A year is missing, or filed twice.",
    two_currencies: "The years use different currencies.",
    figure_missing: "A needed number is missing.",
    no_money: "Cash covers all the money in the business.",
    tax_unclear: "A year's tax is unclear, and could decide it.",
  },
  how: "How is this counted?",
  /** The same question read aloud in the Plain view, where every tower has one. */
  howOf: "How is this counted? {name}",
  yearEnd: "The last report year ended {day}.",
  rule: "Rule version: {rule}",
  leases: "Rented assets may be left out.",
  limits: "It can't say why, or if it will last.",
  /** What the ring shapes mean, behind the same question (S112-AC13). */
  wet: "Wide water: 5 good years. Narrow: 3 or 4.",
  dry: "Dry ditch: fewer. Posts: not known.",
  reading: "Reading the reports",
  failed: "The reports did not answer",
} as const;

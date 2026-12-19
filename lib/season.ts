/** The winter holidays: 1 December to 10 January. */
export function isFestiveSeason(d = new Date()) {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 10);
}

/** The year being welcomed (2027 in December 2026 and in January 2027). */
export function newYear(d = new Date()) {
  return d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear();
}

export function festiveGreeting(d = new Date()) {
  const late = d.getMonth() === 0 || (d.getMonth() === 11 && d.getDate() >= 26);
  return late ? `Gëzuar Vitin e Ri ${newYear(d)}!` : "Gëzuar Festat!";
}

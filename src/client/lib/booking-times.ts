// Slots arrive in Melbourne wall time, formatted as HH:MM.
export function groupSlots(slots: string[]) {
  return [
    { label: "Morning", times: slots.filter(t => t < "12:00") },
    { label: "Afternoon", times: slots.filter(t => t >= "12:00" && t < "17:00") },
    { label: "Evening", times: slots.filter(t => t >= "17:00") },
  ].filter(group => group.times.length > 0);
}

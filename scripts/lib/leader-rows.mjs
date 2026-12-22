// True when two `government.leaders` rows name the same people with the same dates, so only
// a title was reworded ("President of Nauru" to "President of Naoero"). That is not a
// change of leader, and the World Monitor would have nothing to say about it.
const people = (row) => JSON.stringify((row?.value?.items ?? []).map((i) => i.text).sort());
export const sameLeaders = (a, b) => Boolean(a?.value?.items && b?.value?.items) && people(a) === people(b);

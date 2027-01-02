// Generated providers publish `services`; the bundled BrightGrid demo publishes `capabilities`.
export function publishedOfferings(catalog) {
  const list = catalog?.services ?? catalog?.capabilities;
  return Array.isArray(list) && list.every((item) => item?.id && item?.name) ? list : [];
}

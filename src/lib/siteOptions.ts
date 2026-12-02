/**
 * The Site or source choices: the state config's own options, then the
 * claimant's from Preferences. A custom option the config already offers, in
 * any letter case, isn't listed twice.
 */
export function siteChoices(
  configSites: readonly string[],
  customSites: readonly string[],
): string[] {
  const seen = new Set(configSites.map((site) => site.toLowerCase()))
  const choices = [...configSites]
  for (const site of customSites) {
    const key = site.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    choices.push(site)
  }
  return choices
}

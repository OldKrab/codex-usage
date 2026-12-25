export function getWeekWindowFromUsage(usage) {
  return (usage?.windows || []).find(window => window?.label === 'Week')
}

const minute = 60 * 1000
const hour = 60 * minute

function isWindowReset(previous, next, now) {
  const previousResetAt = Number(previous.resetAt || 0)
  const nextResetAt = Number(next.resetAt || 0)
  if (previousResetAt > 0 && now >= previousResetAt - 10 * minute) return true
  if (previousResetAt <= 0 || nextResetAt <= 0) return false
  if (next.label === 'Week') return Math.abs(nextResetAt - previousResetAt) > hour
  const shortHours = Number.parseFloat(next.label)
  return /^\d+(?:\.\d+)?h$/i.test(next.label) && nextResetAt - previousResetAt >= shortHours * hour / 2
}

function isConfirmedRegression(previous, next, previouslyObserved) {
  if (!previouslyObserved || !Number.isFinite(previouslyObserved.usedPercent)) return false
  return previouslyObserved.usedPercent < previous.usedPercent
    && next.usedPercent >= previouslyObserved.usedPercent
    && Math.abs(Number(next.resetAt || 0) - Number(previouslyObserved.resetAt || 0)) <= 10 * minute
}

function isTransientRegression(previous, next, now, previouslyObserved) {
  if (!previous || !next || !Number.isFinite(previous.usedPercent) || !Number.isFinite(next.usedPercent)) return false
  return next.usedPercent < previous.usedPercent
    && (/^\d+(?:\.\d+)?h$/i.test(next.label) || next.usedPercent <= 1)
    && !isWindowReset(previous, next, now)
    && !isConfirmedRegression(previous, next, previouslyObserved)
}

export function isLikelyTransientUsageGlitch(previousUsage, nextUsage, now = Date.now(), previouslyObservedUsage) {
  return isTransientRegression(getWeekWindowFromUsage(previousUsage), getWeekWindowFromUsage(nextUsage), now, getWeekWindowFromUsage(previouslyObservedUsage))
}

export function preserveTransientWindowRegressions(previousUsage, nextUsage, now = Date.now(), previouslyObservedUsage) {
  if (!nextUsage?.windows) return nextUsage
  return {
    ...nextUsage,
    windows: nextUsage.windows.map(window => {
      const previous = (previousUsage?.windows || []).find(candidate => candidate?.label === window?.label)
      const previouslyObserved = (previouslyObservedUsage?.windows || []).find(candidate => candidate?.label === window?.label)
      return isTransientRegression(previous, window, now, previouslyObserved)
        ? { ...window, ...previous }
        : window
    }),
  }
}

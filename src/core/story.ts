import type { SourceMetrics, StoryCardData } from '../types'
import { formatDuration } from './analytics'

const sourceLabel = (source: SourceMetrics['source']) => source === 'combined' ? 'your digital life' : source === 'chatgpt' ? 'ChatGPT' : source[0].toUpperCase() + source.slice(1)

export const buildStory = (metrics: SourceMetrics, sourceCount: number): StoryCardData[] => {
  const label = sourceLabel(metrics.source)
  const top = metrics.topItems[0]
  const hasDuration = metrics.durationMs > 0
  const activityWord = metrics.source === 'chatgpt' ? 'prompts' : metrics.source === 'spotify' ? 'streams' : metrics.source === 'netflix' ? 'views' : 'recorded moments'
  const archetype = metrics.longestStreak >= 14 ? 'The Ritualist' : metrics.activeDays >= 100 ? 'The Regular' : metrics.topItems.length >= 5 ? 'The Explorer' : 'The Selective'
  const cards: StoryCardData[] = [
    {
      id: 'opening',
      eyebrow: 'Your Yearmix',
      headline: `A year of ${label}, remixed.`,
      body: metrics.source === 'combined' ? `Built from ${sourceCount} imported sources. Every number traces back to your files.` : 'Calculated locally from the records you imported.',
      kind: 'opening',
    },
    {
      id: 'scale',
      eyebrow: 'The big number',
      headline: `${metrics.eventCount.toLocaleString()} ${activityWord}`,
      body: `Across ${metrics.activeDays.toLocaleString()} active days in the selected period.`,
      stat: metrics.eventCount.toLocaleString(),
      detail: 'measured events',
      kind: 'scale',
    },
  ]

  if (top) cards.push({
    id: 'top',
    eyebrow: 'Kept coming back',
    headline: top.label,
    body: `${top.value.toLocaleString()} recorded ${top.value === 1 ? 'appearance' : 'appearances'}${top.durationMs > 0 ? ` · ${formatDuration(top.durationMs)}` : ''}.`,
    stat: `#1`,
    detail: 'top item',
    kind: 'top',
  })

  if (metrics.peakMonth) cards.push({
    id: 'timeline',
    eyebrow: 'Peak chapter',
    headline: metrics.peakMonth.label,
    body: `${metrics.peakMonth.count.toLocaleString()} recorded events made it your busiest observed month.`,
    stat: metrics.peakMonth.count.toLocaleString(),
    detail: 'events that month',
    kind: 'timeline',
  })

  cards.push({
    id: 'streak',
    eyebrow: 'On a roll',
    headline: `${metrics.longestStreak.toLocaleString()} days straight`,
    body: 'Your longest consecutive run, calculated in your selected timezone.',
    stat: metrics.longestStreak.toLocaleString(),
    detail: 'day streak',
    kind: 'streak',
  })

  if (hasDuration) cards.push({
    id: 'duration',
    eyebrow: 'Time, when the file knows it',
    headline: formatDuration(metrics.durationMs),
    body: 'Summed only from records that include an actual duration. Views and messages are never converted into time.',
    stat: formatDuration(metrics.durationMs),
    detail: 'verified duration',
    kind: 'scale',
  })

  cards.push(
    {
      id: 'archetype',
      eyebrow: 'Your pattern',
      headline: archetype,
      body: archetype === 'The Ritualist' ? 'Consistency carried your year. Small repetitions became the shape of it.' : archetype === 'The Regular' ? 'You returned often enough for the ordinary days to become the story.' : archetype === 'The Explorer' ? 'Your records spread across many favorites. Curiosity beat repetition.' : 'A smaller set held your attention. You knew what you liked.',
      kind: 'archetype',
    },
    {
      id: 'finale',
      eyebrow: 'That was your year',
      headline: 'Keep the story. Leave the raw data.',
      body: 'Export a safe summary card, review every included field, or clear the session completely.',
      kind: 'finale',
    },
  )
  return cards
}

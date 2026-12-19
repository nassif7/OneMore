import { TAGS } from '@/constants/tags'
import type { WidgetProps } from '@/helpers/widgetSync'
import OneMoreWidget from './OneMoreWidget'

// createWidget would register the layout natively; here it hands back the compiled body instead.
jest.mock('expo-widgets', () => ({
  createWidget: (_name: string, body: unknown) => body,
}))

// The 'widget' directive compiles the body to source that runs in the widget's own JS context, with
// @expo/ui's components and modifiers as globals. Run that same source with simple stand-ins.
type Node = {
  type: string
  props: Record<string, unknown> & { children?: unknown }
}
const COMPONENTS = ['Button', 'Circle', 'HStack', 'Spacer', 'Text', 'VStack', 'ZStack']
const MODIFIERS = [
  'background',
  'buttonStyle',
  'containerBackground',
  'font',
  'foregroundStyle',
  'frame',
  'kerning',
  'layoutPriority',
  'lineLimit',
  'minimumScaleFactor',
  'offset',
  'padding',
  'widgetURL',
]
const jsx = (type: string, props: Node['props']): Node => ({ type, props })
const body = new Function('_jsx', '_jsxs', ...COMPONENTS, ...MODIFIERS, `return (${String(OneMoreWidget)})`)(
  jsx,
  jsx,
  ...COMPONENTS,
  ...MODIFIERS.map((name) => (...args: unknown[]) => ({ name, args })),
) as (props: Partial<WidgetProps>, environment: Record<string, unknown>) => Node

const DAY_START = new Date(2026, 5, 15).getTime()
const NOW = new Date(2026, 5, 15, 8, 10).getTime()
const base: WidgetProps = {
  baseCount: 2,
  dayStart: DAY_START,
  lastLoggedAt: DAY_START + 7 * 60 * 60 * 1000,
  pendingTs: [],
  interactive: true,
  avgGapLabel: 'N/A',
  nextAt: null,
  line: 'GO ON THEN.',
}

const render = (props: Partial<WidgetProps>, widgetFamily = 'systemSmall') =>
  body({ ...base, ...props }, { widgetFamily, colorScheme: 'light', date: NOW, timestamp: NOW })

const nodes = (n: unknown): Node[] => {
  if (Array.isArray(n)) return n.flatMap(nodes)
  if (!n || typeof n !== 'object' || !('type' in n)) return []
  const node = n as Node
  return [node, ...nodes(node.props.children)]
}
const texts = (tree: Node) =>
  nodes(tree)
    .filter((n) => n.type === 'Text' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string)
const button = (tree: Node) => nodes(tree).find((n) => n.type === 'Button')

describe('OneMoreWidget face', () => {
  it.each(['systemSmall', 'systemMedium'])('%s: with a guess the circle shows only the tag label', (family) => {
    const tree = render({ guess: 'AFTER_MEAL' }, family)
    const inButton = texts(button(tree) as Node)
    expect(inButton).toEqual(['AFTER MEAL'])
    expect(texts(tree).some((t) => t.includes('+'))).toBe(false)
    const label = nodes(button(tree)).find((n) => n.props.children === 'AFTER MEAL') as Node
    expect(label.props.modifiers).toEqual(
      expect.arrayContaining([
        {
          name: 'font',
          args: [{ family: 'DINCondensed-Bold', size: expect.any(Number) }],
        },
        { name: 'lineLimit', args: [1] },
        { name: 'minimumScaleFactor', args: [expect.any(Number)] },
        { name: 'foregroundStyle', args: ['#FFFFFF'] },
      ]),
    )
  })

  it.each(['systemSmall', 'systemMedium'])('%s: without a guess the circle still reads ONE / MORE', (family) => {
    expect(texts(button(render({}, family)) as Node)).toEqual(['ONE', 'MORE'])
  })

  it('uses the same label as the app for every tag', () => {
    for (const tag of TAGS) expect(texts(button(render({ guess: tag.id })) as Node)).toEqual([tag.label])
  })

  it('shows no guess on iOS 16 (no button) or on the lock screen', () => {
    for (const [family, interactive] of [
      ['systemSmall', false],
      ['systemMedium', false],
      ['accessoryCircular', true],
      ['accessoryRectangular', true],
    ] as const) {
      const tree = render({ guess: 'COFFEE', interactive }, family)
      expect(button(tree)).toBeUndefined()
      expect(texts(tree)).not.toContain('COFFEE')
    }
  })
})

describe('OneMoreWidget count', () => {
  const yesterday = DAY_START - 10 * 60 * 1000
  const today = DAY_START + 8 * 60 * 60 * 1000

  it.each([
    ['systemSmall', true],
    ['systemSmall', false],
    ['systemMedium', true],
    ['accessoryCircular', true],
    ['accessoryRectangular', true],
  ] as const)('%s (interactive %s) shows baseCount + pending taps from this day', (family, interactive) => {
    expect(texts(render({ baseCount: 2, pendingTs: [yesterday, today], interactive }, family))).toContain('3')
  })

  it('takes "last" from the latest of lastLoggedAt and the pending taps', () => {
    const lastOf = (tree: Node) => nodes(tree).find((n) => n.type === 'Text' && n.props.date instanceof Date)?.props.date
    expect(lastOf(render({ pendingTs: [today] }))).toBeUndefined() // small interactive has no LAST line
    expect(lastOf(render({ pendingTs: [today] }, 'systemMedium'))).toEqual(new Date(today))
    expect(lastOf(render({ lastLoggedAt: null, pendingTs: [] }, 'systemMedium'))).toBeUndefined()
    expect(texts(render({ lastLoggedAt: null, pendingTs: [] }, 'systemMedium'))).toContain('NONE')
  })
})

describe('OneMoreWidget onPress', () => {
  const press = (props: Partial<WidgetProps>) => (button(render(props)) as Node).props.onPress as () => unknown

  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(NOW)
  })
  afterEach(() => jest.useRealTimers())

  it('returns only the queue, with the guess recorded for this tap', () => {
    expect(
      press({
        pendingTs: [1],
        pendingGuesses: { '1': 'STRESSED' },
        guess: 'COFFEE',
      })(),
    ).toEqual({
      pendingTs: [1, NOW],
      pendingGuesses: { '1': 'STRESSED', [String(NOW)]: 'COFFEE' },
    })
  })

  it('without a guess keeps earlier guesses and leaves out the key when there are none', () => {
    expect(press({ pendingTs: [1], pendingGuesses: { '1': 'STRESSED' } })()).toEqual({ pendingTs: [1, NOW], pendingGuesses: { '1': 'STRESSED' } })
    const plain = press({ pendingTs: [1] })() as object
    expect(plain).toEqual({ pendingTs: [1, NOW] })
    expect(plain).not.toHaveProperty('pendingGuesses')
  })
})

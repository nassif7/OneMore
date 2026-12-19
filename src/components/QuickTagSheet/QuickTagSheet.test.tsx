import { QuickTagSheetProps } from '@/types'
import React from 'react'
import { AccessibilityInfo, Text, TouchableOpacity } from 'react-native'
import { act, create, ReactTestInstance, ReactTestRenderer } from 'react-test-renderer'
import QuickTagSheet from './index'

const baseProps = (): QuickTagSheetProps => ({
  visible: true,
  initialTags: [],
  showSkipNudge: false,
  onDone: jest.fn(),
  onSkip: jest.fn(),
  onDisablePrompt: jest.fn(),
  onClose: jest.fn(),
})

const render = (overrides: Partial<QuickTagSheetProps> = {}) => {
  const props = { ...baseProps(), ...overrides }
  let tree!: ReactTestRenderer
  act(() => {
    tree = create(<QuickTagSheet {...props} />)
  })
  return { tree, props }
}

const touchables = (tree: ReactTestRenderer) => tree.root.findAllByType(TouchableOpacity)
const tile = (tree: ReactTestRenderer, label: string) => touchables(tree).find((t) => t.props.accessibilityRole === 'checkbox' && t.props.accessibilityLabel === label)!
const button = (tree: ReactTestRenderer, text: string) =>
  touchables(tree).find((t) => t.findAllByType(Text).some((n: ReactTestInstance) => n.props.children === text))!
const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map((n) => n.props.children)
const press = (node: ReactTestInstance) => act(() => node.props.onPress())
const checked = (tree: ReactTestRenderer) =>
  touchables(tree)
    .filter((t) => t.props.accessibilityRole === 'checkbox' && t.props.accessibilityState?.checked)
    .map((t) => t.props.accessibilityLabel)

describe('QuickTagSheet', () => {
  it('starts from initialTags and saves nothing per tap', () => {
    const { tree, props } = render({ initialTags: ['COFFEE'] })
    expect(checked(tree)).toEqual(['COFFEE'])
    expect(texts(tree)).toContain('1 OF 2')

    press(tile(tree, 'BORED'))
    expect(checked(tree)).toEqual(['COFFEE', 'BORED'])
    expect(texts(tree)).toContain('2 OF 2')
    expect(texts(tree)).toContain("THAT'S THE LOT.")
    expect(props.onDone).not.toHaveBeenCalled()
  })

  it('DONE hands over the selection in tap order', () => {
    const { tree, props } = render()
    press(tile(tree, 'STRESSED'))
    press(tile(tree, 'COFFEE'))
    press(button(tree, 'DONE'))
    expect(props.onDone).toHaveBeenCalledWith(['STRESSED', 'COFFEE'])
  })

  it('a backdrop tap also hands over the selection', () => {
    const { tree, props } = render({ initialTags: ['BORED'] })
    const backdrop = touchables(tree).find((t) => t.props.accessibilityLabel === 'Close')!
    press(backdrop)
    expect(props.onDone).toHaveBeenCalledWith(['BORED'])
    expect(props.onClose).not.toHaveBeenCalled()
  })

  it('ignores a 3rd tag, shows MAX 2 for about 1.2s and announces it', () => {
    jest.useFakeTimers()
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    const { tree } = render({ initialTags: ['COFFEE', 'BORED'] })

    press(tile(tree, 'SOCIAL'))
    expect(checked(tree)).toEqual(['COFFEE', 'BORED'])
    expect(texts(tree)).toContain('MAX 2')
    expect(announce).toHaveBeenCalledWith('Max 2 tags')

    act(() => {
      jest.advanceTimersByTime(1300)
    })
    expect(texts(tree)).not.toContain('MAX 2')
    announce.mockRestore()
    jest.useRealTimers()
  })

  it('SKIP goes through onSkip and closes without calling onDone', () => {
    const { tree, props } = render({ initialTags: ['COFFEE'] })
    press(button(tree, 'SKIP'))
    expect(props.onSkip).toHaveBeenCalledTimes(1)
    expect(props.onClose).toHaveBeenCalledTimes(1)
    expect(props.onDone).not.toHaveBeenCalled()
  })

  it('after SKIP with the nudge, closing from the nudge view does not save again', () => {
    const { tree, props } = render({ showSkipNudge: true })
    press(button(tree, 'SKIP'))
    expect(texts(tree)).toContain('SKIPPED.')

    press(touchables(tree).find((t) => t.props.accessibilityLabel === 'Close')!)
    press(button(tree, 'NO'))
    expect(props.onSkip).toHaveBeenCalledTimes(1)
    expect(props.onDone).not.toHaveBeenCalled()
    expect(props.onClose).toHaveBeenCalled()
  })

  it('reopening starts again from the new initialTags', () => {
    const { tree, props } = render({ initialTags: [] })
    press(tile(tree, 'COFFEE'))
    act(() => tree.update(<QuickTagSheet {...props} visible={false} />))
    act(() => tree.update(<QuickTagSheet {...props} visible initialTags={['BORED']} />))
    expect(checked(tree)).toEqual(['BORED'])
  })
})

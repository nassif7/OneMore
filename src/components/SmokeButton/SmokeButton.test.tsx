import { TAG_MAP } from '@/constants/tags'
import React from 'react'
import { Text, TouchableOpacity } from 'react-native'
import { act, create, ReactTestRenderer } from 'react-test-renderer'
import SmokeButton from './index'

const render = (guess?: 'COFFEE' | 'AFTER_MEAL' | null, onPress = jest.fn(() => Promise.resolve())) => {
  let tree!: ReactTestRenderer
  act(() => {
    tree = create(<SmokeButton onPress={onPress} guess={guess} />)
  })
  const button = tree.root.findByType(TouchableOpacity)
  const texts = tree.root.findAllByType(Text).map((n) => n.props.children)
  return { tree, button, texts, onPress }
}

describe('SmokeButton', () => {
  it('without a guess renders "+ ONE MORE", labelled "One more"', () => {
    const { button, texts, tree } = render()
    expect(texts).toEqual(['+\nONE MORE'])
    expect(button.props.accessibilityRole).toBe('button')
    expect(button.props.accessibilityLabel).toBe('One more')
    expect(tree.root.findAllByType(TAG_MAP.COFFEE.icon)).toHaveLength(0)
  })

  it('a null guess renders exactly like no guess', () => {
    expect(render(null).texts).toEqual(['+\nONE MORE'])
    expect(render(null).button.props.accessibilityLabel).toBe('One more')
  })

  it('with a guess renders "+", the tag icon (white, 34) and the tag label', () => {
    const { button, texts, tree } = render('COFFEE')
    expect(texts).toEqual(['+', 'COFFEE'])
    const icon = tree.root.findByType(TAG_MAP.COFFEE.icon)
    expect(icon.props).toMatchObject({ size: 34, strokeWidth: 3, color: '#fff' })
    expect(button.props.accessibilityLabel).toBe('One more, coffee')
  })

  it('lower-cases multi-word labels for the screen reader', () => {
    const { button, texts } = render('AFTER_MEAL')
    expect(texts).toEqual(['+', 'AFTER MEAL'])
    expect(button.props.accessibilityLabel).toBe('One more, after meal')
  })

  it('keeps the same button style with and without a guess', () => {
    expect(render('COFFEE').button.props.style).toEqual(render().button.props.style)
  })

  it('calls onPress when tapped', async () => {
    const { button, onPress } = render('COFFEE')
    await act(async () => {
      await button.props.onPress()
    })
    expect(onPress).toHaveBeenCalledTimes(1)
  })
})

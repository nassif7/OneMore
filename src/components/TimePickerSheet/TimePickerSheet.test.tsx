import { TagId, TimePickerSheetProps } from '@/types'
import React from 'react'
import { Text, TouchableOpacity } from 'react-native'
import { act, create, ReactTestRenderer } from 'react-test-renderer'
import TimePickerSheet from './index'

jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null }))

const render = (tags: TagId[], onTagsChange = jest.fn()) => {
  const props: TimePickerSheetProps = { visible: true, value: new Date(2024, 0, 15, 9, 0), onChange: jest.fn(), tags, onTagsChange, onSave: jest.fn(), onClose: jest.fn() }
  let tree!: ReactTestRenderer
  act(() => {
    tree = create(<TimePickerSheet {...props} />)
  })
  return { tree, onTagsChange }
}

const tiles = (tree: ReactTestRenderer) => tree.root.findAllByType(TouchableOpacity).filter((t) => t.props.accessibilityRole === 'checkbox')
const tile = (tree: ReactTestRenderer, label: string) => tiles(tree).find((t) => t.props.accessibilityLabel === label)!
const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map((n) => n.props.children)

describe('TimePickerSheet tags', () => {
  it('shows both tags of a 2-tag entry as picked, with the shared footer', () => {
    const { tree } = render(['COFFEE', 'STRESSED'])
    const picked = tiles(tree).filter((t) => t.props.accessibilityState.checked).map((t) => t.props.accessibilityLabel)
    expect(picked).toEqual(['COFFEE', 'STRESSED'])
    expect(texts(tree)).toContain('2 OF 2')
  })

  it('uses the edit hint, pointing to SAVE rather than swipe-down', () => {
    const { tree } = render(['COFFEE'])
    expect(texts(tree)).toContain('PICK ONE MORE, OR SAVE.')
    expect(texts(tree)).not.toContain('TAP ONE MORE, OR SWIPE DOWN.')
  })

  it('removes one tag and keeps the other', () => {
    const { tree, onTagsChange } = render(['COFFEE', 'STRESSED'])
    act(() => tile(tree, 'COFFEE').props.onPress())
    expect(onTagsChange).toHaveBeenCalledWith(['STRESSED'])
  })

  it('turning the last tag off gives an empty list (saved untagged)', () => {
    const { tree, onTagsChange } = render(['BORED'])
    act(() => tile(tree, 'BORED').props.onPress())
    expect(onTagsChange).toHaveBeenCalledWith([])
  })

  it('ignores a 3rd tag', () => {
    const { tree, onTagsChange } = render(['COFFEE', 'STRESSED'])
    act(() => tile(tree, 'SOCIAL').props.onPress())
    expect(onTagsChange).not.toHaveBeenCalled()
    expect(texts(tree)).toContain('MAX 2')
  })
})

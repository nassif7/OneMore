import { TagPickerFooterProps } from '@/types'
import React from 'react'
import { Text } from 'react-native'
import { act, create, ReactTestRenderer } from 'react-test-renderer'
import TagPickerFooter from './index'

const hint = (props: TagPickerFooterProps) => {
  let tree!: ReactTestRenderer
  act(() => {
    tree = create(<TagPickerFooter {...props} />)
  })
  const texts = tree.root.findAllByType(Text)
  return texts[texts.length - 1].props.children
}

describe('TagPickerFooter hint', () => {
  it('edit: the 1-tag hint points to SAVE', () => {
    expect(hint({ count: 1, showLimit: false, context: 'edit' })).toBe('PICK ONE MORE, OR SAVE.')
  })

  it('edit: the 0 and 2 hints are the same as quick', () => {
    expect(hint({ count: 0, showLimit: false, context: 'edit' })).toBe('PICK UP TO TWO.')
    expect(hint({ count: 2, showLimit: false, context: 'edit' })).toBe("THAT'S THE LOT.")
  })

  it('quick is the default, with the swipe-down hint at 1 tag', () => {
    expect(hint({ count: 1, showLimit: false })).toBe('TAP ONE MORE, OR SWIPE DOWN.')
    expect(hint({ count: 1, showLimit: false, context: 'quick' })).toBe('TAP ONE MORE, OR SWIPE DOWN.')
  })
})

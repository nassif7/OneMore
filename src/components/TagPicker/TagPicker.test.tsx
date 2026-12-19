import { TagId, TagPickerProps } from '@/types'
import React from 'react'
import { Text, TouchableOpacity } from 'react-native'
import { act, create, ReactTestRenderer } from 'react-test-renderer'
import TagPicker from './index'

const render = (value: TagId[], guessedTag?: TagId) => {
  const props: TagPickerProps = { value, onChange: jest.fn(), guessedTag }
  let tree!: ReactTestRenderer
  act(() => {
    tree = create(<TagPicker {...props} />)
  })
  return tree
}

/** Labels of the tiles that show the GUESS box. */
const guessTiles = (tree: ReactTestRenderer) =>
  tree.root
    .findAllByType(TouchableOpacity)
    .filter((t) => t.findAllByType(Text).some((n) => n.props.children === 'GUESS'))
    .map((t) => t.props.accessibilityLabel)

describe('TagPicker GUESS label', () => {
  it('shows on the guessed tile while it is picked', () => {
    expect(guessTiles(render(['COFFEE'], 'COFFEE'))).toEqual(['COFFEE'])
  })

  it('is only on the guessed tile, not on another picked tile', () => {
    expect(guessTiles(render(['COFFEE', 'STRESSED'], 'COFFEE'))).toEqual(['COFFEE'])
  })

  it('hides when the guessed tile is turned off', () => {
    expect(guessTiles(render(['STRESSED'], 'COFFEE'))).toEqual([])
  })

  it('never shows without a guessedTag (History)', () => {
    expect(guessTiles(render(['COFFEE', 'STRESSED']))).toEqual([])
  })
})

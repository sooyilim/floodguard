import React, { useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { RichEditor, RichToolbar, actions } from 'react-native-pell-rich-editor';
import { theme } from '../theme/theme';
import { hp, wp } from '../helpers/common';

interface RichTextEditorProps {
  editorRef: React.RefObject<RichEditor>;
  onChange: (text: string) => void;
  initialContent?: string;
}

const RichTextEditor: React.FC<RichTextEditorProps> = ({ editorRef, onChange, initialContent = '' }) => {
  useEffect(() => {
    if (editorRef.current && initialContent) {
      editorRef.current.setContentHTML(initialContent);
    }
  }, [editorRef.current, initialContent]);

  return (
    <View style={styles.container}>
      <RichToolbar
      actions = {[
        actions.setBold,
        actions.setItalic,
        actions.setUnderline,
        actions.setStrikethrough,
        actions.insertOrderedList,
        actions.blockquote,
        actions.alignLeft,
        actions.alignCenter,
        actions.alignRight,
        actions.checkboxList,
        actions.code,
        actions.line,
        actions.heading1,
        actions.heading4,
      ]}
      iconMap={{
        [actions.heading1]:({tintColor})=><Text style={{color: tintColor}}>H1</Text>,
        [actions.heading4]:({tintColor})=><Text style={{color: tintColor}}>H4</Text>
      }}
      style = {styles.richBar}
      flatContainerStyle={styles.flatStyle}
      selectedIconTint={theme.colors.primaryDark}
      editor={editorRef}
      disabled={false}
      />
      <RichEditor
        ref={editorRef}
        onChange={onChange}
        placeholder="Write your post..."
        initialContentHTML={initialContent}
        style={styles.editor}
      />
    </View>
  )
}

export default RichTextEditor

const styles = StyleSheet.create({
  container: {
    width: wp(90),
    height: hp(30),
  },
  richBar: {
    borderTopRightRadius: theme.radius.xl,
    borderTopLeftRadius: theme.radius.xl,
    backgroundColor: theme.colors.gray,
  },
  rich: {
    minHeight: 240,
    flex: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: theme.radius.xl,
    borderBottomRightRadius: theme.radius.xl,
    borderColor: theme.colors.gray,
    padding: 5,
  },
  editor: {
    flex: 1,
    backgroundColor: theme.colors.white,
    padding: 2,
  },
  contentStyle: {
    color: theme.colors.textDark,
  },
  flatStyle: {
    paddingHorizontal: 8,
    gap: 3,
  }
})
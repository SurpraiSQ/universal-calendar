import { Text, TextInput, View } from 'react-native';
import type { KeyboardTypeOptions } from 'react-native';

export default function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, colors }: {
  label: string; value: string; onChangeText: (s: string) => void; placeholder?: string;
  secureTextEntry?: boolean; keyboardType?: KeyboardTypeOptions; multiline?: boolean;
  colors: { text: string; muted: string; border: string; surface: string };
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 5 }}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.muted}
        secureTextEntry={secureTextEntry} keyboardType={keyboardType} multiline={multiline}
        style={{ borderColor: colors.border, backgroundColor: colors.surface, borderWidth: 1, borderRadius: 12, padding: 12, color: colors.text, minHeight: multiline ? 68 : 46 }} />
    </View>
  );
}

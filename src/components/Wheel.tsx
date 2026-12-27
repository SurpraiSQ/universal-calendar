import { useRef, useEffect } from 'react';
import { ScrollView, Text, View, Pressable, Platform, type ScrollViewInstance } from 'react-native';

/** Simple accessible spinning selector. Verify snapping/scroll physics on a physical iPhone. */
export default function Wheel({ label, values, value, onChange, colors }: {
 label: string; values: string[]; value: string; onChange: (value: string) => void;
 colors: { text: string; muted: string; border: string; surface: string; primary: string };
}) {
 const ref = useRef<ScrollViewInstance>(null);
 const height = 42;
 useEffect(() => {
  const idx = values.indexOf(value);
  if (idx >= 0) ref.current?.scrollTo({ y: idx * height, animated: false });
 }, [value, values.join('|')]);
 return (
  <View style={{ flex: 1, minWidth: 80 }}>
   <Text style={{ textAlign: 'center', color: colors.muted, marginBottom: 5, fontSize: 12 }}>{label}</Text>
   <View style={{ height: height * 3, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
    <View pointerEvents="none" style={{ position: 'absolute', top: height, left: 3, right: 3, height, borderRadius: 10, borderColor: colors.primary, borderWidth: 1, backgroundColor: colors.primary + '14' }} />
    <ScrollView ref={ref} showsVerticalScrollIndicator={false} snapToInterval={height} decelerationRate="fast"
      contentContainerStyle={{ paddingVertical: height }}
      onMomentumScrollEnd={e => {
       const index = Math.max(0, Math.min(values.length - 1, Math.round(e.nativeEvent.contentOffset.y / height)));
       onChange(values[index]);
      }}>
      {values.map(v => (
       <Pressable key={v} onPress={() => onChange(v)} style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: v === value ? colors.text : colors.muted, fontWeight: v === value ? '700' : '400', fontSize: Platform.OS === 'ios' ? 22 : 19 }}>{v}</Text>
       </Pressable>
      ))}
    </ScrollView>
   </View>
  </View>
 );
}

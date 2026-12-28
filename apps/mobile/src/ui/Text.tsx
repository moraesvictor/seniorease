import { Text as NativeText, type TextProps } from "react-native";
import { colors, FONT, MAX_FONT_SCALE } from "../theme";

const SIZES = { small: 19, body: 22, title: 26, page: 32 };

interface Props extends TextProps {
  size?: keyof typeof SIZES;
  strong?: boolean;
  color?: string;
}

export function Text({ size = "body", strong, color = colors.text, style, ...rest }: Props) {
  return (
    <NativeText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[
        {
          fontFamily: FONT,
          fontWeight: strong ? "700" : "400",
          fontSize: SIZES[size],
          lineHeight: Math.round(SIZES[size] * (strong ? 1.25 : 1.4)),
          color,
        },
        style,
      ]}
      {...rest}
    />
  );
}

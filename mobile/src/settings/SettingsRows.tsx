import { Icon, isControlIcon, type IconName } from "../components/ui/Icon";
import React, { ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { P } from "../components/P";
import { cardLift } from "../components/ui/RealButton";

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View className="gap-2">
    <P className="px-1 text-[13px] uppercase tracking-wider text-[#a1a1a6]">{title}</P>
    {/* shadow lives on the outer view: overflow-hidden would clip it on iOS */}
    <View className="rounded-[18px] bg-[#2c2c2b]" style={cardLift}>
      <View className="overflow-hidden rounded-[18px]">{children}</View>
    </View>
  </View>
);

export const Row = ({
  icon,
  title,
  subtitle,
  onPress,
  disabled,
  busy,
  right,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
  right?: ReactNode;
}) => (
  <Pressable
    onPress={onPress}
    disabled={disabled || busy || !onPress}
    className="flex-row items-center gap-3.5 px-4 min-h-[60px] py-3 active:bg-[#353534]"
    style={{ opacity: disabled ? 0.4 : 1 }}
  >
    <Icon name={icon} size={22} color={isControlIcon(icon) ? "#E5E5E7" : undefined} />
    <View className="flex-1 gap-0.5">
      <P className="text-[17px]">{title}</P>
      {subtitle && <P className="text-sm text-[#a1a1a6]">{subtitle}</P>}
    </View>
    {busy ? <ActivityIndicator color="#E5E5E7" /> : right}
  </Pressable>
);

export const Divider = () => <View className="h-px ml-[54px] bg-[#3a3a39]" />;

import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../../src/components/P";

export default function CoachScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="items-center justify-center flex-1 gap-4 px-10">
        <View className="items-center justify-center rounded-full size-16 bg-[#2c2c2b]">
          <Ionicons name="sparkles-outline" size={28} color="#E5E5E7" />
        </View>
        <P className="text-2xl text-center" fontFamily="Rubik-SemiBold">
          Coach is coming
        </P>
        <P className="text-base text-center text-[#a1a1a6]">
          It will answer questions about your training and warn you before you
          overdo it.
        </P>
      </View>
    </SafeAreaView>
  );
}

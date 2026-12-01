import React, { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const Sheet = ({
  visible,
  onClose,
  children,
  tall = false,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  tall?: boolean;
}) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView behavior="padding" className="justify-end flex-1">
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          className="absolute inset-0 bg-neutral-950/80"
        />
        <View
          className="px-5 pt-2.5 rounded-t-[28px] bg-modal"
          style={{
            paddingBottom: insets.bottom + 20,
            maxHeight: "92%",
            height: tall ? "92%" : undefined,
          }}
        >
          <View className="self-center w-9 h-[5px] mb-5 rounded-full bg-[#48484a]" />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

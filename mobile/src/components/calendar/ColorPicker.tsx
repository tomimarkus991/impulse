import { ReportRoot } from "../../devReport/ReportOverlay";
import { Modal, Pressable, View } from "react-native";
import { colors } from "../../config";
import { useModal } from "../../hooks/ModalContext";

interface Props {
  onPick: (color: string) => void;
}

export const ColorPicker = ({ onPick }: Props) => {
  const { isColorPickerModalVisible, setIsColorPickerModalVisible } = useModal();

  const closeModal = () => {
    setIsColorPickerModalVisible(false);
  };
  return (
    <Modal
      visible={isColorPickerModalVisible}
      onRequestClose={closeModal}
      transparent
      animationType="slide"
    >
      <ReportRoot>
        <Pressable
          onPress={closeModal}
          className="absolute top-0 left-0 w-full h-full bg-neutral-950 opacity-30"
        />
        <View className="p-4 mx-auto my-auto rounded-3xl bg-modal max-w-32">
          <View className="flex-row flex-wrap gap-2 max-w-32">
            {Object.values(colors.events).map(color => {
              return (
                <Pressable
                  key={color}
                  className="mx-auto rounded-full size-10"
                  style={{ backgroundColor: color }}
                  onPress={() => {
                    onPick(color);
                    setIsColorPickerModalVisible(false);
                  }}
                />
              );
            })}
          </View>
        </View>
      </ReportRoot>
    </Modal>
  );
};

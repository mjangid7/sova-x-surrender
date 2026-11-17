import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, View } from "react-native";
import { Button, ErrorText, Field } from "@/components/ui";
import { displayBirthDate, formatBirthDateInput, parseBirthDate } from "@/lib/dates";

const EARLIEST = new Date(1900, 0, 1);

/** A date as YYYY-MM-DD in local time (the picker hands back local midnight). */
function isoOf(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/**
 * Date of birth: type the digits and the dashes appear (11121995 shows 11-12-1995), or pick
 * it from the phone's own calendar. `value` is what the field shows, in DD-MM-YYYY.
 */
export function DateOfBirthField(props: {
  label: string;
  value: string;
  onChange(value: string): void;
  invalidText: string;
  pickLabel: string;
  doneLabel: string;
  autoFocus?: boolean;
}) {
  const { value, onChange } = props;
  const [picking, setPicking] = useState(false);
  const parsed = parseBirthDate(value);
  // Say so as soon as all eight digits are in and they don't make a real date.
  const invalid = value.replace(/\D/g, "").length === 8 && !parsed;
  const today = new Date();
  const initial = parsed
    ? new Date(`${parsed}T12:00:00`)
    : new Date(today.getFullYear() - 25, today.getMonth(), today.getDate());

  function picked(event: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === "android") setPicking(false);
    if (event.type === "set" && date) onChange(displayBirthDate(isoOf(date)));
  }

  function openPicker() {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: initial,
        mode: "date",
        maximumDate: today,
        minimumDate: EARLIEST,
        onChange: picked,
      });
      return;
    }
    setPicking(true);
  }

  return (
    <View>
      <Field
        label={props.label}
        value={value}
        onChangeText={(text) => onChange(formatBirthDateInput(text))}
        placeholder="DD-MM-YYYY"
        keyboardType="number-pad"
        autoComplete="birthdate-full"
        maxLength={10}
        autoFocus={props.autoFocus}
      />
      {invalid && <ErrorText>{props.invalidText}</ErrorText>}
      {/* The native calendar exists on phones only; in a browser, typing is the way. */}
      {Platform.OS !== "web" && !picking && (
        <Button label={props.pickLabel} variant="quiet" onPress={openPicker} />
      )}
      {Platform.OS === "ios" && picking && (
        <>
          <DateTimePicker
            value={initial}
            mode="date"
            display="spinner"
            maximumDate={today}
            minimumDate={EARLIEST}
            themeVariant="dark"
            onChange={(event, date) => {
              if (date) onChange(displayBirthDate(isoOf(date)));
            }}
          />
          <Button label={props.doneLabel} variant="quiet" onPress={() => setPicking(false)} />
        </>
      )}
    </View>
  );
}

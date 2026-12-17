import type { Profile } from "../types";
import { SelectField } from "./SelectField";

export function ProfileSelect({ profiles, value, onChange }: { profiles: Profile[]; value: string; onChange: (v: string) => void }) {
  return <SelectField className="profile-select" label="사업장 프로필" options={[{ value: "", label: "사업장 선택" }, ...profiles.map(p => ({value: p.user_id, label: p.display_name}))]} value={value} onChange={onChange}/>;
}

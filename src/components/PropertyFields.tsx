import { LocationPicker } from "./LocationPicker";

type Values = {
  name?: string;
  area?: string;
  nearSchool?: string;
  address?: string;
  description?: string;
  rules?: string;
  latitude?: string;
  longitude?: string;
};

export function PropertyFields({ values = {} }: { values?: Values }) {
  return (
    <>
      <label>
        Property name
        <input name="name" required defaultValue={values.name} />
      </label>
      <label>
        Area
        <input name="area" required defaultValue={values.area} />
      </label>
      <label>
        Nearest school or campus
        <input name="nearSchool" defaultValue={values.nearSchool} />
      </label>
      <label>
        Address (not shown to the public)
        <textarea name="address" required rows={2} defaultValue={values.address} />
      </label>
      <label>
        Description
        <textarea name="description" rows={3} defaultValue={values.description} />
      </label>
      <label>
        House rules
        <textarea name="rules" rows={3} defaultValue={values.rules} />
      </label>
      <p className="hint">Phone numbers, emails and links are removed from anything the public sees.</p>
      <LocationPicker latitude={values.latitude} longitude={values.longitude} />
    </>
  );
}

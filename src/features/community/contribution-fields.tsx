import { categories } from "@/lib/catalog";
import { useState, type ChangeEvent } from "react";
import { ServiceMultiPicker } from "@/features/services/multi-picker";
import { PlacePicker } from "@/features/services/search-form";
import { COVERAGES, type Service } from "@/features/services/model";
import type { Place } from "@/features/locations/model";
import { PROVINCES } from "@/lib/geography";
import { isPublicHttpUrl } from "@/lib/public-url";
import { ageGroups, type ResourceInput } from "@/features/resources/validation";
import { DuplicateFinder } from "./duplicate-finder";
import styles from "@/components/ui.module.css";
import formStyles from "./contribution-form.module.css";

function validatePublicLink(event: ChangeEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const link = input.value.trim();
  input.setCustomValidity(
    link && !isPublicHttpUrl(link)
      ? "Usá un enlace público que empiece con http:// o https:// y no incluya credenciales."
      : "",
  );
}

export function ContributionFields({
  defaults,
  resourceId,
  name,
  onNameChange,
  scope,
  onScopeChange,
  sourceUrl,
  note,
  services,
  initialPlace,
}: {
  defaults: Partial<ResourceInput>;
  resourceId: string;
  name: string;
  onNameChange: (value: string) => void;
  scope: ResourceInput["scope"];
  onScopeChange: (value: ResourceInput["scope"]) => void;
  sourceUrl: string;
  note: string;
  services: Service[];
  initialPlace?: Place | null;
}) {
  const [selectedCategories, setSelectedCategories] = useState(
    defaults.categoryIds ?? [],
  );
  const [province, setProvince] = useState(defaults.province ?? "");
  const [place, setPlace] = useState<Place | null>(initialPlace ?? null);
  const hasDetails = Boolean(
    resourceId ||
    defaults.website ||
    defaults.phone ||
    defaults.hours ||
    defaults.coverage ||
    defaults.ageGroups?.length,
  );
  const serviceRequired = selectedCategories.some(
    (id) => id === "profesionales" || id === "centros",
  );
  return (
    <>
      <fieldset className={formStyles.group}>
        <legend>1. Datos del recurso</legend>
        <div className={formStyles.intro}>
          <div className="form-field">
            <label htmlFor="name">Nombre del recurso *</label>
            <p className={styles.meta} id="name-hint">
              Usá el nombre que figura en la fuente, con al menos 3 caracteres.
            </p>
            <input
              id="name"
              name="name"
              aria-describedby="name-hint"
              minLength={3}
              maxLength={160}
              required
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Nombre del lugar, profesional o servicio"
            />
          </div>
          {!resourceId && <DuplicateFinder name={name} />}
        </div>
        <fieldset>
          <legend>Tipo de recurso * · Elegí una o más opciones</legend>
          <div className={styles.choices}>
            {categories.map((c, index) => (
              <label
                htmlFor={`category-${c.id}`}
                className={styles.choice}
                key={c.id}
              >
                <input
                  id={`category-${c.id}`}
                  name="categoryIds"
                  type="checkbox"
                  value={c.id}
                  checked={selectedCategories.includes(c.id)}
                  ref={
                    index === 0
                      ? (input) => {
                          input?.setCustomValidity(
                            selectedCategories.length
                              ? ""
                              : "Elegí al menos un tipo de recurso.",
                          );
                        }
                      : undefined
                  }
                  onChange={(event) =>
                    setSelectedCategories(
                      event.target.checked
                        ? [...selectedCategories, c.id]
                        : selectedCategories.filter((id) => id !== c.id),
                    )
                  }
                />
                {c.name}
              </label>
            ))}
          </div>
        </fieldset>
        <ServiceMultiPicker
          services={services}
          initial={defaults.serviceIds}
          required={serviceRequired}
        />
        <div className="form-field">
          <label htmlFor="description">Qué ofrece *</label>
          <p id="description-hint" className={styles.meta}>
            Describí el servicio en al menos 30 caracteres. Por ejemplo,
            «Orienta a familias sobre los trámites de inscripción escolar».
          </p>
          <textarea
            id="description"
            name="description"
            aria-describedby="description-hint"
            rows={3}
            minLength={30}
            maxLength={2000}
            required
            defaultValue={defaults.description}
            placeholder="Incluí solo datos que se puedan comprobar."
          />
        </div>
      </fieldset>
      <fieldset className={formStyles.group}>
        <legend>2. Ubicación y alcance</legend>
        <div className="form-field">
          <label htmlFor="scope">¿Dónde está disponible? *</label>
          <select
            id="scope"
            name="scope"
            required
            value={scope}
            onChange={(e) =>
              onScopeChange(e.target.value as ResourceInput["scope"])
            }
          >
            <option value="national">Todo el país</option>
            <option value="province">Una provincia</option>
            <option value="local">Una localidad</option>
          </select>
        </div>
        {scope === "province" && (
          <div className="form-field">
            <label htmlFor="province">Provincia *</label>
            <select
              id="province"
              name="province"
              required
              value={province}
              onChange={(event) => {
                setProvince(event.target.value);
                setPlace(null);
              }}
            >
              <option value="">Elegí una provincia</option>
              {PROVINCES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {scope === "local" && (
          <div className={styles.stack}>
            <PlacePicker
              key={scope}
              province={province}
              onProvinceChange={setProvince}
              initialPlace={place}
              onPlaceChange={setPlace}
              placeName="placeId"
              required
            />
            <input type="hidden" name="locality" value={place?.name ?? ""} />
            <p className={styles.meta}>
              Compartí la localidad del recurso. No incluyas domicilios
              familiares.
            </p>
          </div>
        )}
      </fieldset>
      <fieldset className={formStyles.group}>
        <legend>3. Fuente y revisión</legend>
        <div className="form-field">
          <label htmlFor="sourceUrl">Enlace a la fuente *</label>
          <p id="source-hint" className={styles.meta}>
            Pegá el enlace directo a la página oficial o la publicación que
            confirma los datos.
          </p>
          <input
            id="sourceUrl"
            name="sourceUrl"
            type="url"
            aria-describedby="source-hint"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            onChange={validatePublicLink}
            maxLength={1000}
            required
            defaultValue={sourceUrl}
            placeholder="https://"
          />
        </div>
        <div className="form-field">
          <label htmlFor="note">
            {resourceId ? "Qué cambió" : "Qué comprobaste"} *
          </label>
          <p className={styles.meta} id="note-hint">
            Escribí al menos 10 caracteres para quienes revisen tu aporte. Si
            tenés relación con el recurso, aclaralo acá.
          </p>
          <textarea
            id="note"
            name="note"
            aria-describedby="note-hint"
            minLength={10}
            maxLength={1000}
            rows={2}
            required
            defaultValue={note}
            placeholder={
              resourceId
                ? "Por ejemplo, el sitio oficial informa un nuevo horario."
                : "Por ejemplo, confirmé los servicios en la página del centro."
            }
          />
        </div>
      </fieldset>
      <details
        className={formStyles.disclosure}
        open={hasDetails}
        onInvalidCapture={(event) => {
          event.currentTarget.open = true;
        }}
      >
        <summary>Contacto, horarios, cobertura y edades (opcional)</summary>
        <div className={formStyles.group}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="website-resource">Sitio o perfil público</label>
              <input
                id="website-resource"
                name="website"
                type="url"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={validatePublicLink}
                maxLength={1000}
                defaultValue={defaults.website}
                placeholder="https://"
              />
            </div>
            <div className="form-field">
              <label htmlFor="phone">Teléfono público del recurso</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                maxLength={80}
                defaultValue={defaults.phone}
              />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="hours">Horarios o modalidad de atención</label>
            <input
              id="hours"
              name="hours"
              maxLength={300}
              defaultValue={defaults.hours}
            />
          </div>
          <div className="form-field">
            <label htmlFor="coverage">
              Obras sociales o cobertura informada
            </label>
            <p className={styles.meta} id="coverage-hint">
              Incluí solo lo que la fuente informa. La cobertura y los turnos
              pueden cambiar.
            </p>
            <select
              id="coverage"
              name="coverage"
              aria-describedby="coverage-hint"
              defaultValue={
                COVERAGES.some((value) => value === defaults.coverage)
                  ? defaults.coverage
                  : ""
              }
            >
              {COVERAGES.map((value) => (
                <option key={value} value={value}>
                  {value || "Sin informar"}
                </option>
              ))}
            </select>
          </div>
          <fieldset>
            <legend>Edades atendidas, si están informadas</legend>
            <div className={styles.choices}>
              {ageGroups.map((age) => (
                <label
                  key={age}
                  htmlFor={`age-${age}`}
                  className={styles.choice}
                >
                  <input
                    id={`age-${age}`}
                    name="ageGroups"
                    type="checkbox"
                    value={age}
                    defaultChecked={defaults.ageGroups?.includes(age)}
                  />
                  {age}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </details>
      <label htmlFor="contribution-consent" className={styles.choice}>
        <input
          id="contribution-consent"
          name="consent"
          type="checkbox"
          required
        />
        Confirmo que puedo compartir esta información pública del recurso. No
        incluye datos de menores, historias clínicas ni contactos privados. *
      </label>
    </>
  );
}

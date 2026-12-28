"use client";

import type { CareOverview } from "@seniorease/domain";
import { roleLabel } from "./family/ui";

const PROFILE_TYPES: Record<CareOverview["access"], string> = { account: "Rede de apoio", device: "Idoso" };

export function ProfileType({ access }: Pick<CareOverview, "access">) {
  return (
    <div>
      <dt>Tipo de perfil</dt>
      <dd>{PROFILE_TYPES[access]}</dd>
    </div>
  );
}

export function PeopleHelped({ caringFor }: Pick<CareOverview, "caringFor">) {
  return (
    <div>
      <dt>Quem você ajuda</dt>
      {caringFor.length === 0 && <dd>Você ainda não ajuda ninguém.</dd>}
      {caringFor.map(({ personId, name, role }) => (
        <dd key={personId}>
          {name}, {roleLabel(role).toLowerCase()}
        </dd>
      ))}
    </div>
  );
}

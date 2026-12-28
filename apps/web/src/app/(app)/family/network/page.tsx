"use client";

import type { CareMember, CareRole, CreatedCode } from "@seniorease/domain";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { careClient } from "@/modules/care/care-client";
import { DeletePersonSection } from "@/modules/care/family/delete-person-section";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { InviteCode } from "@/modules/care/family/invite-code";
import { LeaveDialog, useLeaveNetwork } from "@/modules/care/family/leave-network";
import { MemberCard, type MemberChanges } from "@/modules/care/family/member-card";
import { ConfirmAction, ErrorNote, focusMainHeading, LoadError, PageTitle, RoleField } from "@/modules/care/family/ui";
import { useLoaded } from "@/modules/care/family/use-loaded";

function InviteMember() {
  const { person, explain } = useCaredPerson();
  const [relationship, setRelationship] = useState("");
  const [role, setRole] = useState<CareRole>("supporter");
  const [invite, setInvite] = useState<CreatedCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isCreating) return;
    if (!relationship.trim()) {
      setError(`Escreva o que a pessoa convidada é de ${person.name}.`);
      return;
    }
    setError(null);
    setIsCreating(true);
    try {
      const input = { personId: person.personId, role, relationship: relationship.trim() };
      setInvite(await careClient.createInvite(input));
      setRelationship("");
    } catch (cause) {
      setError(explain(cause));
    } finally {
      setIsCreating(false);
    }
  }

  if (invite) {
    return (
      <>
        <InviteCode invite={invite} />
        <div className="se-actions">
          <Button variant="secondary" onClick={() => setInvite(null)}>
            Convidar outra pessoa
          </Button>
        </div>
      </>
    );
  }

  return (
    <Card as="section" className="se-section" aria-labelledby="invite-heading">
      <h2 id="invite-heading">Convidar alguém</h2>
      <form onSubmit={handleSubmit} className="se-form" noValidate>
        <Input
          label={`Essa pessoa é o quê de ${person.name}? Por exemplo: filho, vizinha`}
          type="text"
          autoComplete="off"
          value={relationship}
          onChange={(event) => setRelationship(event.target.value)}
        />
        <RoleField value={role} onChange={setRole} />
        {error && <ErrorNote>{error}</ErrorNote>}
        <Button type="submit" aria-disabled={isCreating}>
          {isCreating ? "Criando..." : "Criar código"}
        </Button>
      </form>
    </Card>
  );
}

export default function FamilyNetworkPage() {
  const { person, myUserId, canEdit, notify, explain, reload: reloadOverview } = useCaredPerson();
  const { data: members, setData: setMembers, error, reload } = useLoaded(careClient.network);
  const leaveNetwork = useLeaveNetwork();
  const [toRemove, setToRemove] = useState<CareMember | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const isBusy = useRef(false);
  const cancelRemoval = useCallback(() => setToRemove(null), []);
  const sorted = [...(members ?? [])].sort((a, b) => a.position - b.position);

  async function run(action: () => Promise<void>) {
    if (isBusy.current) return false;
    isBusy.current = true;
    setActionError(null);
    try {
      await action();
      return true;
    } catch (cause) {
      setActionError(explain(cause));
      return false;
    } finally {
      isBusy.current = false;
    }
  }

  function move(index: number, offset: -1 | 1) {
    const ids = sorted.map(({ id }) => id);
    const [moved] = ids.splice(index, 1);
    if (!moved) return;
    ids.splice(index + offset, 0, moved);
    void run(async () => {
      setMembers(await careClient.reorderNetwork(person.personId, ids));
      notify(`${sorted[index]?.name} agora está na posição ${index + offset + 1}.`);
    });
  }

  function save(member: CareMember, changes: MemberChanges) {
    return run(async () => {
      setMembers(await careClient.updateMember(person.personId, member.id, changes));
      notify(`Mudanças salvas: ${member.name}.`);
      if (member.userId === myUserId && changes.role !== member.role) await reloadOverview();
    });
  }

  function remove(member: CareMember) {
    setToRemove(null);
    void run(async () => {
      if (member.userId === myUserId) return leaveNetwork(member);
      await careClient.removeMember(person.personId, member.id);
      setMembers((current) => current?.filter(({ id }) => id !== member.id) ?? null);
      notify(`${member.name} saiu da rede.`);
      focusMainHeading({ preventScroll: true });
    });
  }

  const isLeaving = toRemove !== null && toRemove.userId === myUserId;

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Rede de apoio de {person.name}</PageTitle>
        <p className="se-lead">Quem chamar primeiro se um remédio não for confirmado.</p>
      </div>
      <p className="se-next-step">
        A ordem e a espera ficam salvas, mas o SeniorEase ainda não envia avisos para o celular.
      </p>

      {error && <LoadError message={error} onRetry={reload} />}
      {actionError && <ErrorNote>{actionError}</ErrorNote>}
      {!members && !error && <Waiting label="Carregando a rede de apoio" shape="list" />}
      {members?.length === 0 && <p>Ninguém na rede ainda.</p>}
      {members && !canEdit && <p>Só quem é responsável pode mudar a rede. Você pode sair quando quiser.</p>}

      {sorted.length > 0 && (
        <ol className="se-list">
          {sorted.map((member, index) => (
            <MemberCard
              key={member.id}
              member={member}
              number={index + 1}
              total={sorted.length}
              isMe={member.userId === myUserId}
              canEdit={canEdit}
              onMove={(offset) => move(index, offset)}
              onSave={(changes) => save(member, changes)}
              onRemove={() => setToRemove(member)}
            />
          ))}
        </ol>
      )}

      {members && canEdit && <InviteMember />}

      {members && <DeletePersonSection members={members} />}

      {isLeaving && <LeaveDialog onConfirm={() => remove(toRemove)} onCancel={cancelRemoval} />}
      {toRemove && !isLeaving && (
        <ConfirmAction
          title="Remover da rede"
          description={`${toRemove.name} deixa de ver o dia de ${person.name}. Para voltar, vai precisar de um novo convite.`}
          confirmLabel="Remover"
          onConfirm={() => remove(toRemove)}
          onCancel={cancelRemoval}
        />
      )}
    </PageContainer>
  );
}

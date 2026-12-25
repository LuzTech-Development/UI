import { useState } from 'react';
import {
    Modal,
    Button,
    Select,
    Field,
    Badge,
    MessageBar,
    Card,
    Icon
} from '@luztech-development/ui/react';
export function ProjectDemo({ pt }: { pt: boolean }) {
    const [revision, refresh] = useState(0);
    const [city, setCity] = useState('rio');
    const [project, setProject] = useState('Atlas');
    const [draft, setDraft] = useState(project);
    const [open, setOpen] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const [saved, setSaved] = useState(false);
    const close = pt ? 'Fechar' : 'Close';
    const cancel = pt ? 'Cancelar' : 'Cancel';
    const edit = pt ? 'Editar projeto' : 'Edit project';
    const discard = pt ? 'Descartar alterações' : 'Discard changes';
    function dismiss() {
        if (project !== draft) setConfirm(true);
        else setOpen(false);
    }
    return (
        <>
            <Card>
                <div className="demo-row">
                    <div className="demo-actions">
                        <Icon name="folder" size={24} />
                        <strong>{project}</strong>
                        <Badge tone="success">{pt ? 'Ativo' : 'Active'}</Badge>
                    </div>
                    <Button
                        appearance="primary"
                        icon="edit"
                        onClick={() => {
                            setDraft(project);
                            setOpen(true);
                            setSaved(false);
                        }}>
                        {edit}
                    </Button>
                </div>
                {saved && (
                    <MessageBar tone="success">
                        {pt
                            ? 'Projeto atualizado nesta demonstração.'
                            : 'Project updated in this demo.'}
                    </MessageBar>
                )}
            </Card>
            <Modal
                open={open}
                onClose={dismiss}
                title={edit}
                columns={2}
                closeLabel={close}
                description={
                    pt
                        ? 'Altere o nome ou cancele para testar a confirmação.'
                        : 'Rename the project or cancel to try the confirmation dialog.'
                }
                aside={
                    <>
                        <Badge tone="info">{pt ? 'Prévia' : 'Preview'}</Badge>
                        <p
                            style={{
                                overflowWrap: 'anywhere',
                                marginTop: '12px'
                            }}>
                            {draft || '—'}
                        </p>
                    </>
                }
                footer={
                    <>
                        <Button onClick={dismiss}>{cancel}</Button>
                        <Button
                            type="submit"
                            form="edit-demo"
                            appearance="primary"
                            icon="save"
                            disabled={!draft.trim()}>
                            {pt ? 'Salvar' : 'Save'}
                        </Button>
                    </>
                }>
                <form
                    id="edit-demo"
                    onSubmit={event => {
                        event.preventDefault();
                        if (!draft.trim()) return;
                        setProject(draft.trim());
                        setOpen(false);
                        setSaved(true);
                    }}>
                    <Field
                        label={pt ? 'Nome do projeto' : 'Project name'}
                        value={draft}
                        maxLength={80}
                        onChange={e => setDraft(e.target.value)}
                        error={
                            draft.trim()
                                ? undefined
                                : pt
                                  ? 'Informe um nome.'
                                  : 'Enter a name.'
                        }
                    />
                    <Select
                        id="city"
                        name="city"
                        label={pt ? 'Cidade' : 'City'}
                        value={city}
                        onChange={setCity}
                        emptyText="No matching city"
                        options={[
                            { value: 'rio', label: 'Rio de Janeiro' },
                            {
                                value: 'disabled',
                                label: 'São Carlos',
                                disabled: true
                            },
                            ...(revision === 1
                                ? [{ value: 'sc', label: 'Santa Cruz' }]
                                : revision === 2
                                  ? []
                                  : [{ value: 'sp', label: 'São Paulo' }]),
                            {
                                value: 'cwb',
                                label: 'Curitiba',
                                keywords: 'Paraná'
                            },
                            ...(revision === 2
                                ? [{ value: 'sp', label: 'São Paulo' }]
                                : [])
                        ]}
                    />
                    <button
                        type="button"
                        id="refresh-options"
                        onClick={() => refresh(n => (n + 1) % 3)}>
                        Refresh options
                    </button>
                </form>
                <Modal
                    title={discard + '?'}
                    closeLabel={close}
                    open={confirm}
                    onClose={() => setConfirm(false)}
                    footer={
                        <>
                            <Button onClick={() => setConfirm(false)}>
                                {pt ? 'Continuar editando' : 'Keep editing'}
                            </Button>
                            <Button
                                appearance="danger"
                                onClick={() => {
                                    setConfirm(false);
                                    setOpen(false);
                                }}>
                                {discard}
                            </Button>
                        </>
                    }>
                    {pt
                        ? 'O nome anterior será mantido.'
                        : 'The original name will be kept.'}
                </Modal>
            </Modal>
        </>
    );
}

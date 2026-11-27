import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { createBuild, fetchBuild, updateBuild } from "../api/builds.js";
import { fetchHero } from "../api/heroes.js";
import { fetchItems } from "../api/items.js";
import ItemPicker from "../components/ItemPicker.jsx";
import SelectedItems from "../components/SelectedItems.jsx";

const MAX_ITEMS = 12;

export default function BuildFormPage() {
    const { heroId: heroIdParam, buildId } = useParams();
    const isEdit = Boolean(buildId);
    const navigate = useNavigate();

    const [hero, setHero] = useState(null);
    const [items, setItems] = useState([]);
    const [status, setStatus] = useState("loading");
    const [loadError, setLoadError] = useState("");

    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [selectedIds, setSelectedIds] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        setStatus("loading");

        async function load() {
            // na edição, o herói vem da própria build
            const build = isEdit ? await fetchBuild(buildId, signal) : null;
            const [heroData, itemsData] = await Promise.all([
                fetchHero(build ? build.hero_id : heroIdParam, signal),
                fetchItems(signal),
            ]);

            if (build) {
                setName(build.name);
                setDescription(build.description ?? "");
                setSelectedIds(
                    [...build.items]
                        .sort((a, b) => a.position - b.position)
                        .map((entry) => entry.item.id),
                );
            }
            setHero(heroData);
            setItems(itemsData);
            setStatus("ready");
        }

        load().catch((err) => {
            if (err.name === "AbortError") return;
            setLoadError(
                err.status === 404 ? "Build ou herói não encontrado." : err.message,
            );
            setStatus("error");
        });

        return () => controller.abort();
    }, [isEdit, buildId, heroIdParam]);

    const itemsById = useMemo(
        () => new Map(items.map((item) => [item.id, item])),
        [items],
    );
    const selectedItems = selectedIds.map((id) => itemsById.get(id));
    const full = selectedIds.length >= MAX_ITEMS;

    const addItem = (id) =>
        setSelectedIds((ids) =>
            ids.includes(id) || ids.length >= MAX_ITEMS ? ids : [...ids, id],
        );

    const removeItem = (id) =>
        setSelectedIds((ids) => ids.filter((current) => current !== id));

    const moveItem = (index, delta) =>
        setSelectedIds((ids) => {
            const target = index + delta;
            if (target < 0 || target >= ids.length) return ids;
            const next = [...ids];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });

    async function handleSubmit(event) {
        event.preventDefault();
        setSubmitError("");

        if (!name.trim()) {
            setSubmitError("Dê um nome para a build.");
            return;
        }
        if (selectedIds.length === 0) {
            setSubmitError("Escolha ao menos 1 item.");
            return;
        }

        const payload = {
            name: name.trim(),
            description: description.trim() || null,
            items: selectedIds,
        };

        setSubmitting(true);
        try {
            if (isEdit) {
                await updateBuild(buildId, payload);
            } else {
                await createBuild({ ...payload, hero_id: hero.id });
            }
            navigate(`/heroes/${hero.id}`);
        } catch (err) {
            setSubmitError(err.message);
            setSubmitting(false);
        }
    }

    return (
        <main className="page">
            <Link to={hero ? `/heroes/${hero.id}` : "/"} className="back-link">
                ← {hero ? hero.name : "Heróis"}
            </Link>

            {status === "loading" && <p>Carregando...</p>}
            {status === "error" && <p role="alert">{loadError}</p>}

            {status === "ready" && (
                <form className="build-form" onSubmit={handleSubmit}>
                    <h1>
                        {isEdit ? "Editar build de" : "Nova build para"} {hero.name}
                    </h1>

                    <label htmlFor="build-name">Nome</label>
                    <input
                        id="build-name"
                        value={name}
                        maxLength={80}
                        onChange={(e) => setName(e.target.value)}
                    />

                    <label htmlFor="build-description">Descrição (opcional)</label>
                    <textarea
                        id="build-description"
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                    />

                    <div className="form-columns">
                        <section>
                            <h2>Itens</h2>
                            <ItemPicker
                                items={items}
                                selectedIds={selectedIds}
                                onAdd={addItem}
                                full={full}
                            />
                        </section>

                        <section>
                            <h2>
                                Ordem de compra ({selectedIds.length}/{MAX_ITEMS})
                            </h2>
                            <SelectedItems
                                items={selectedItems}
                                onMove={moveItem}
                                onRemove={removeItem}
                            />
                        </section>
                    </div>

                    {submitError && <p role="alert">{submitError}</p>}

                    <button type="submit" className="primary" disabled={submitting}>
                        {submitting
                            ? "Salvando..."
                            : isEdit
                                ? "Salvar alterações"
                                : "Salvar build"}
                    </button>
                </form>
            )}
        </main>
    );
}
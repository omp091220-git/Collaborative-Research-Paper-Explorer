import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  Plus,
  ArrowLeft,
  FileText,
  Globe,
  Lock,
  Trash2,
  Search,
  Check,
  ExternalLink,
} from 'lucide-react';
import { useLibrary } from '../../context/LibraryContext';
import papersService from '../../services/papers.service';
import PageHeader from '../../components/layout/PageHeader';
import CollectionCard from '../../components/collections/CollectionCard';
import CreateCollectionModal from '../../components/collections/CreateCollectionModal';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import { formatAuthors, formatDate } from '../../utils/formatters';

export default function CollectionsPage() {
  const { collections, createCollection, deleteCollection, togglePaperInCollection } = useLibrary();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [collectionToDelete, setCollectionToDelete] = useState(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState(null);
  const [addPapersOpen, setAddPapersOpen] = useState(false);
  const [allPapers, setAllPapers] = useState([]);
  const [loadingPapers, setLoadingPapers] = useState(false);
  const [paperSearch, setPaperSearch] = useState('');

  const selectedCollection = useMemo(
    () => collections.find((c) => c.id === selectedCollectionId) || null,
    [collections, selectedCollectionId]
  );

  useEffect(() => {
    if (!selectedCollectionId && !addPapersOpen) return;
    let active = true;
    const loadPapers = async () => {
      setLoadingPapers(true);
      try {
        const res = await papersService.getPapers({ limit: 100 });
        if (active) {
          setAllPapers(Array.isArray(res?.papers) ? res.papers : []);
        }
      } catch {
        // Keep empty list if fetch fails
      } finally {
        if (active) setLoadingPapers(false);
      }
    };
    loadPapers();
    return () => {
      active = false;
    };
  }, [selectedCollectionId, addPapersOpen]);

  const collectionPapers = useMemo(() => {
    if (!selectedCollection) return [];
    const idSet = new Set(selectedCollection.paperIds || []);
    return allPapers.filter((p) => idSet.has(p.id));
  }, [selectedCollection, allPapers]);

  const filteredModalPapers = useMemo(() => {
    const q = paperSearch.trim().toLowerCase();
    if (!q) return allPapers;
    return allPapers.filter(
      (p) =>
        p.title?.toLowerCase().includes(q) ||
        (Array.isArray(p.authors) && p.authors.join(' ').toLowerCase().includes(q))
    );
  }, [allPapers, paperSearch]);

  const handleCreateCollection = ({ name, description, isPrivate }) => {
    createCollection(name, description, isPrivate);
  };

  const handleConfirmDelete = () => {
    if (!collectionToDelete) return;
    const id = typeof collectionToDelete === 'string' ? collectionToDelete : collectionToDelete.id;
    deleteCollection(id);
    if (selectedCollectionId === id) {
      setSelectedCollectionId(null);
    }
    setCollectionToDelete(null);
  };

  // Detail View when a collection is opened
  if (selectedCollection) {
    return (
      <div className="space-y-6 animate-fadeIn">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedCollectionId(null)}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-theme-secondary hover:text-theme-main transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Collections</span>
          </button>

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setPaperSearch('');
                setAddPapersOpen(true);
              }}
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Papers</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setCollectionToDelete(selectedCollection)}
              className="gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </Button>
          </div>
        </div>

        <div className="p-6 bg-theme-card rounded-2xl border border-theme-subtle space-y-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-400 flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-theme-main">{selectedCollection.name}</h1>
            <Badge variant={selectedCollection.isPublic ? 'cyan' : 'default'} size="xs">
              {selectedCollection.isPublic ? (
                <>
                  <Globe className="w-2.5 h-2.5" /> Public
                </>
              ) : (
                <>
                  <Lock className="w-2.5 h-2.5" /> Private
                </>
              )}
            </Badge>
          </div>
          {selectedCollection.description && (
            <p className="text-sm text-theme-secondary">{selectedCollection.description}</p>
          )}
          <p className="text-xs text-theme-muted">
            {selectedCollection.paperIds?.length || 0} paper
            {(selectedCollection.paperIds?.length || 0) === 1 ? '' : 's'} in this collection
          </p>
        </div>

        {loadingPapers ? (
          <div className="p-8 text-center text-sm text-theme-muted">Loading collection papers...</div>
        ) : collectionPapers.length === 0 ? (
          <EmptyState
            title="No papers in this collection yet"
            description="Add papers from your explorer library to organize them in this collection."
            icon={FileText}
            actionLabel="Add Papers"
            onAction={() => {
              setPaperSearch('');
              setAddPapersOpen(true);
            }}
          />
        ) : (
          <div className="space-y-3">
            {collectionPapers.map((paper) => (
              <div
                key={paper.id}
                className="p-4 sm:p-5 rounded-2xl bg-theme-card border border-theme-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-violet-500/40 transition"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/papers/${paper.id}`}
                    className="text-sm sm:text-base font-bold text-theme-main hover:text-violet-400 transition line-clamp-2"
                  >
                    {paper.title}
                  </Link>
                  <p className="text-xs text-theme-secondary mt-1 truncate">
                    {formatAuthors(paper.authors, 4)}
                    {paper.uploaded_at ? ` • ${formatDate(paper.uploaded_at, { shortMonth: true })}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/papers/${paper.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-theme-elevated hover:bg-violet-500/15 text-theme-main border border-theme-subtle transition"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => togglePaperInCollection(selectedCollection.id, paper.id)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 transition cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add Papers Modal */}
        <Modal
          isOpen={addPapersOpen}
          onClose={() => setAddPapersOpen(false)}
          title={`Add Papers to "${selectedCollection.name}"`}
          description="Select papers to include or remove from this collection."
          maxWidth="max-w-lg"
          footer={
            <Button variant="primary" size="sm" onClick={() => setAddPapersOpen(false)}>
              Done
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={paperSearch}
                onChange={(e) => setPaperSearch(e.target.value)}
                placeholder="Search papers by title or author..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-theme-elevated border border-theme-subtle text-theme-main focus:outline-none focus:border-violet-500"
              />
            </div>

            {loadingPapers ? (
              <p className="text-xs text-theme-muted py-4 text-center">Loading papers...</p>
            ) : filteredModalPapers.length === 0 ? (
              <p className="text-xs text-theme-muted py-4 text-center">No matching papers found.</p>
            ) : (
              <div className="space-y-2">
                {filteredModalPapers.map((paper) => {
                  const inCol = (selectedCollection.paperIds || []).includes(paper.id);
                  return (
                    <button
                      key={paper.id}
                      type="button"
                      onClick={() => togglePaperInCollection(selectedCollection.id, paper.id)}
                      className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                        inCol
                          ? 'bg-violet-500/10 border-violet-500/40'
                          : 'bg-theme-elevated border-theme-subtle hover:border-violet-500/30'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-semibold text-theme-main truncate">
                          {paper.title}
                        </p>
                        <p className="text-[11px] text-theme-muted truncate">
                          {formatAuthors(paper.authors, 3)}
                        </p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          inCol
                            ? 'bg-violet-600 text-white'
                            : 'bg-theme-card border border-theme-subtle text-theme-muted'
                        }`}
                      >
                        {inCol ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Modal>

        {/* Delete Confirmation */}
        <ConfirmationDialog
          isOpen={Boolean(collectionToDelete)}
          title="Delete Collection"
          message={`Are you sure you want to delete "${collectionToDelete?.name}"? Papers within the explorer will remain intact.`}
          confirmLabel="Delete"
          variant="danger"
          onConfirm={handleConfirmDelete}
          onCancel={() => setCollectionToDelete(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <PageHeader
        title="Research Collections"
        description="Curate themed portfolios of scientific literature for literature reviews, lab seminars, and research grants."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            className="gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>New Collection</span>
          </Button>
        }
      />

      {/* Collections Grid */}
      {collections.length === 0 ? (
        <EmptyState
          title="No research collections"
          description="Group related research papers into organized collections by project, topic, or seminar."
          icon={FolderKanban}
          actionLabel="Create First Collection"
          onAction={() => setCreateModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {collections.map((col) => (
            <CollectionCard
              key={col.id}
              collection={col}
              onSelect={(collection) => setSelectedCollectionId(collection.id)}
              onDelete={(collection) => setCollectionToDelete(collection)}
            />
          ))}
        </div>
      )}

      {/* Create Modal */}
      <CreateCollectionModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateCollection}
      />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        isOpen={Boolean(collectionToDelete)}
        title="Delete Collection"
        message={`Are you sure you want to delete "${collectionToDelete?.name}"? Papers within the explorer will remain intact.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setCollectionToDelete(null)}
      />
    </div>
  );
}

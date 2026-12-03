-- ==============================================================================
-- Hierarchical Research Taxonomy Expansion & Safe Alias Consolidation
--
-- 1. Preserves all existing topic_tags UUIDs and paper_tag_assignments rows.
-- 2. Renames "Deep Learing" -> "Deep Learning" (slug: deep_learning) and reparents
--    it under Computer Science > Artificial Intelligence.
-- 3. Registers legacy root "AI" as an alias of "Artificial Intelligence" in
--    tag_aliases and marks the legacy root row REJECTED (non-destructive).
-- 4. Inserts 55 new hierarchical tags across 8 research domains with
--    is_private = FALSE and status = 'PENDING_APPROVAL' (idempotent).
-- ==============================================================================

CREATE OR REPLACE FUNCTION pg_temp.ensure_pending_tag(
  p_name VARCHAR,
  p_slug VARCHAR,
  p_parent_id UUID,
  p_description TEXT
) RETURNS UUID AS $$
DECLARE
  v_id UUID;
BEGIN
  SELECT id INTO v_id
  FROM topic_tags
  WHERE slug = p_slug
    AND parent_id IS NOT DISTINCT FROM p_parent_id
    AND is_private = FALSE
  LIMIT 1;

  IF v_id IS NULL THEN
    INSERT INTO topic_tags (name, slug, parent_id, description, is_private, status)
    VALUES (p_name, p_slug, p_parent_id, p_description, FALSE, 'PENDING_APPROVAL')
    RETURNING id INTO v_id;
  END IF;

  RETURN v_id;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  v_legacy_ai_id UUID := '589a50ce-0992-4d58-a5e4-6e5c590fc83d';
  v_cs_id        UUID := '620c08f7-edb0-4e9a-adb1-63e60b71955f';
  v_ai_id        UUID := 'ef5f39e2-176d-4bc2-941b-2e1ac19ce4ca';
  v_cv_id        UUID := '5f5283d5-cc1b-42a1-8f00-ed1c13dea8a7';
  v_nlp_id       UUID := '261b637d-7bc3-4103-98c4-01fb7399c61b';
  v_dl_id        UUID := 'f6c2edc2-841d-44f3-b718-798bec353438';
  v_energy_id    UUID := '6bcc17b7-1f61-4e8f-b9ed-f8ef06fdc577';
  v_renew_id     UUID := '309ffb07-49d5-4fcd-8e6d-9a05162110f2';

  -- New intermediate/root IDs
  v_ml_id        UUID;
  v_bio_root_id  UUID;
  v_micro_id     UUID;
  v_molbio_id    UUID;
  v_pharm_id     UUID;
  v_med_root_id  UUID;
  v_pubhealth_id UUID;
  v_clinmed_id   UUID;
  v_psych_root_id UUID;
  v_socpsych_id  UUID;
  v_cogsci_id    UUID;
  v_phys_root_id UUID;
  v_physics_id   UUID;
  v_math_root_id UUID;
  v_appmath_id   UUID;
  v_chem_root_id UUID;
  v_env_id       UUID;
BEGIN
  -- ── Phase 2: Safe Cleanup of Existing Tags ─────────────────────────────────
  -- 1. Rename Deep Learing -> Deep Learning and reparent under Artificial Intelligence
  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_dl_id)
     AND EXISTS (SELECT 1 FROM topic_tags WHERE id = v_ai_id) THEN
    IF NOT EXISTS (
      SELECT 1 FROM topic_tags
      WHERE parent_id = v_ai_id AND slug = 'deep_learning' AND is_private = FALSE AND id <> v_dl_id
    ) THEN
      UPDATE topic_tags
      SET name = 'Deep Learning',
          slug = 'deep_learning',
          parent_id = v_ai_id,
          description = COALESCE(NULLIF(description, ''), 'Neural networks, multi-layer representation learning, and deep architectures')
      WHERE id = v_dl_id;
    END IF;
  END IF;

  -- 2. Register legacy root "AI" as an alias of "Artificial Intelligence" (preserving UUID)
  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_ai_id) THEN
    INSERT INTO tag_aliases (alias_name, alias_slug, canonical_tag_id)
    VALUES ('AI', 'ai', v_ai_id)
    ON CONFLICT (alias_slug) DO UPDATE SET canonical_tag_id = EXCLUDED.canonical_tag_id;
  END IF;

  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_legacy_ai_id) THEN
    UPDATE topic_tags
    SET status = 'REJECTED',
        rejection_reason = 'Consolidated as alias of Computer Science > Artificial Intelligence'
    WHERE id = v_legacy_ai_id;
  END IF;

  -- ── Phase 3: Insert New Hierarchical Taxonomy (PENDING_APPROVAL) ───────────
  -- A. Computer Science & AI
  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_ai_id) THEN
    v_ml_id := pg_temp.ensure_pending_tag('Machine Learning', 'machine_learning', v_ai_id, 'Statistical learning algorithms, supervised and unsupervised models');
    PERFORM pg_temp.ensure_pending_tag('Reinforcement Learning', 'reinforcement_learning', v_ml_id, 'Sequential decision making, policy optimization, and reward-based learning');
    PERFORM pg_temp.ensure_pending_tag('Representation Learning', 'representation_learning', v_ml_id, 'Feature learning, embeddings, and latent space representations');
  END IF;

  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_nlp_id) THEN
    PERFORM pg_temp.ensure_pending_tag('Large Language Models', 'large_language_models', v_nlp_id, 'Foundation language models, pre-training, and instruction tuning');
  END IF;

  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_dl_id) THEN
    PERFORM pg_temp.ensure_pending_tag('Convolutional Neural Networks', 'convolutional_neural_networks', v_dl_id, 'Convolutional architectures for spatial and grid-structured data');
    PERFORM pg_temp.ensure_pending_tag('Recurrent Neural Networks', 'recurrent_neural_networks', v_dl_id, 'Sequence modeling with recurrent, LSTM, and GRU architectures');
  END IF;

  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_cv_id) THEN
    PERFORM pg_temp.ensure_pending_tag('Object Detection', 'object_detection', v_cv_id, 'Localization and classification of objects in images and video');
    PERFORM pg_temp.ensure_pending_tag('Image Recognition', 'image_recognition', v_cv_id, 'Visual classification, residual networks, and scene understanding');
  END IF;

  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_cs_id) THEN
    PERFORM pg_temp.ensure_pending_tag('Software Engineering', 'software_engineering', v_cs_id, 'Software architecture, testing, verification, and developer tooling');
    PERFORM pg_temp.ensure_pending_tag('Distributed Systems', 'distributed_systems', v_cs_id, 'Consensus, fault tolerance, cloud computing, and scalable systems');
    PERFORM pg_temp.ensure_pending_tag('Data Mining & Information Retrieval', 'data_mining_and_information_retrieval', v_cs_id, 'Search engines, knowledge discovery, and large-scale data mining');
  END IF;

  -- B. Biological & Life Sciences
  v_bio_root_id := pg_temp.ensure_pending_tag('Biological & Life Sciences', 'biological_and_life_sciences', NULL, 'Biology, microbiology, genetics, and life science research');
  v_micro_id    := pg_temp.ensure_pending_tag('Microbiology', 'microbiology', v_bio_root_id, 'Study of bacteria, viruses, fungi, and microbial systems');
  PERFORM pg_temp.ensure_pending_tag('Bacteriology', 'bacteriology', v_micro_id, 'Bacterial physiology, pathogens, and microbial ecology');
  PERFORM pg_temp.ensure_pending_tag('Antimicrobial Activity & Resistance', 'antimicrobial_activity_and_resistance', v_micro_id, 'Antibacterial assays, susceptibility, and drug resistance mechanisms');

  v_molbio_id := pg_temp.ensure_pending_tag('Molecular Biology & Genetics', 'molecular_biology_and_genetics', v_bio_root_id, 'Gene expression, molecular pathways, and hereditary biology');
  PERFORM pg_temp.ensure_pending_tag('Genomics', 'genomics', v_molbio_id, 'Genome sequencing, comparative genomics, and functional genomics');
  PERFORM pg_temp.ensure_pending_tag('Bioinformatics', 'bioinformatics', v_molbio_id, 'Computational sequence analysis and biological data modeling');

  v_pharm_id := pg_temp.ensure_pending_tag('Pharmacology & Medicinal Chemistry', 'pharmacology_and_medicinal_chemistry', v_bio_root_id, 'Pharmacodynamics, therapeutic compounds, and bioactive formulations');
  PERFORM pg_temp.ensure_pending_tag('Natural Products & Essential Oils', 'natural_products_and_essential_oils', v_pharm_id, 'Phytochemicals, terpenes, and plant-derived bioactive compounds');
  PERFORM pg_temp.ensure_pending_tag('Drug Discovery', 'drug_discovery', v_pharm_id, 'Lead identification, mixture optimization, and therapeutic screening');

  -- C. Medicine & Health Sciences
  v_med_root_id  := pg_temp.ensure_pending_tag('Medicine & Health Sciences', 'medicine_and_health_sciences', NULL, 'Clinical medicine, epidemiology, and population health');
  v_pubhealth_id := pg_temp.ensure_pending_tag('Public Health & Epidemiology', 'public_health_and_epidemiology', v_med_root_id, 'Population health, disease prevention, and epidemiological studies');
  PERFORM pg_temp.ensure_pending_tag('Aging & Longevity', 'aging_and_longevity', v_pubhealth_id, 'Mortality, healthy aging, and lifespan determinants');
  PERFORM pg_temp.ensure_pending_tag('Preventive Medicine', 'preventive_medicine', v_pubhealth_id, 'Health promotion, risk reduction, and preventive interventions');

  v_clinmed_id := pg_temp.ensure_pending_tag('Clinical Medicine', 'clinical_medicine', v_med_root_id, 'Medical diagnosis, clinical trials, and patient care');
  PERFORM pg_temp.ensure_pending_tag('Oncology', 'oncology', v_clinmed_id, 'Cancer biology, diagnostics, and therapeutics');
  PERFORM pg_temp.ensure_pending_tag('Neurology', 'neurology', v_clinmed_id, 'Nervous system disorders and clinical neuroscience');

  -- D. Psychology & Social Sciences
  v_psych_root_id := pg_temp.ensure_pending_tag('Psychology & Social Sciences', 'psychology_and_social_sciences', NULL, 'Human behavior, cognition, and social sciences');
  v_socpsych_id   := pg_temp.ensure_pending_tag('Social Psychology', 'social_psychology', v_psych_root_id, 'Social interactions, attitudes, and group behavior');
  PERFORM pg_temp.ensure_pending_tag('Social Support & Prosocial Behavior', 'social_support_and_prosocial_behavior', v_socpsych_id, 'Altruism, caregiving, giving/receiving support, and well-being');
  PERFORM pg_temp.ensure_pending_tag('Interpersonal Relationships', 'interpersonal_relationships', v_socpsych_id, 'Marriage, social bonds, and relational dynamics');

  v_cogsci_id := pg_temp.ensure_pending_tag('Cognitive & Behavioral Science', 'cognitive_and_behavioral_science', v_psych_root_id, 'Perception, memory, reasoning, and behavioral experiments');
  PERFORM pg_temp.ensure_pending_tag('Decision Making', 'decision_making', v_cogsci_id, 'Judgment, choice behavior, and cognitive heuristics');
  PERFORM pg_temp.ensure_pending_tag('Behavioral Research', 'behavioral_research', v_cogsci_id, 'Empirical psychological studies and behavioral assessment');

  -- E. Physical Sciences
  v_phys_root_id := pg_temp.ensure_pending_tag('Physical Sciences', 'physical_sciences', NULL, 'Physics, optics, and fundamental physical phenomena');
  v_physics_id   := pg_temp.ensure_pending_tag('Physics', 'physics', v_phys_root_id, 'Theoretical and experimental physics');
  PERFORM pg_temp.ensure_pending_tag('Quantum Physics', 'quantum_physics', v_physics_id, 'Quantum mechanics, entanglement, and quantum information');
  PERFORM pg_temp.ensure_pending_tag('Quantum Optics & Interference', 'quantum_optics_and_interference', v_physics_id, 'Photonics, wave interference, and optical quantum systems');
  PERFORM pg_temp.ensure_pending_tag('Condensed Matter Physics', 'condensed_matter_physics', v_physics_id, 'Solid-state physics, materials, and many-body systems');

  -- F. Mathematics
  v_math_root_id := pg_temp.ensure_pending_tag('Mathematics', 'mathematics', NULL, 'Pure and applied mathematical sciences');
  v_appmath_id   := pg_temp.ensure_pending_tag('Applied Mathematics', 'applied_mathematics', v_math_root_id, 'Mathematical modeling, scientific computing, and analysis');
  PERFORM pg_temp.ensure_pending_tag('Numerical Analysis', 'numerical_analysis', v_appmath_id, 'Discretization, Galerkin methods, and numerical stability');
  PERFORM pg_temp.ensure_pending_tag('Partial Differential Equations', 'partial_differential_equations', v_appmath_id, 'Hyperbolic, parabolic, and elliptic PDE theory and solvers');
  PERFORM pg_temp.ensure_pending_tag('Optimization', 'optimization', v_appmath_id, 'Convex, stochastic, and mixture-design optimization');
  PERFORM pg_temp.ensure_pending_tag('Statistics & Probability', 'statistics_and_probability', v_math_root_id, 'Statistical inference, regression, and stochastic processes');

  -- G. Chemistry
  v_chem_root_id := pg_temp.ensure_pending_tag('Chemistry', 'chemistry', NULL, 'Chemical sciences, synthesis, and molecular analysis');
  PERFORM pg_temp.ensure_pending_tag('Organic Chemistry', 'organic_chemistry', v_chem_root_id, 'Organic compounds, synthesis, and reaction mechanisms');
  PERFORM pg_temp.ensure_pending_tag('Analytical Chemistry', 'analytical_chemistry', v_chem_root_id, 'Spectroscopy, chromatography, and chemical characterization');
  PERFORM pg_temp.ensure_pending_tag('Biochemistry', 'biochemistry', v_chem_root_id, 'Biomolecular chemistry, enzymes, and metabolic pathways');

  -- H. Energy & Environmental Sciences
  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_renew_id) THEN
    PERFORM pg_temp.ensure_pending_tag('Wind Energy', 'wind_energy', v_renew_id, 'Wind turbines, aerodynamics, and wind power integration');
    PERFORM pg_temp.ensure_pending_tag('Energy Storage & Batteries', 'energy_storage_and_batteries', v_renew_id, 'Electrochemical storage, grid batteries, and energy management');
  END IF;

  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_energy_id) THEN
    v_env_id := pg_temp.ensure_pending_tag('Environmental Sciences', 'environmental_sciences', v_energy_id, 'Ecosystems, environmental impact, and sustainability');
    PERFORM pg_temp.ensure_pending_tag('Climate Science', 'climate_science', v_env_id, 'Climate modeling, emissions, and atmospheric science');
    PERFORM pg_temp.ensure_pending_tag('Sustainability', 'sustainability', v_env_id, 'Sustainable engineering, circular economy, and resource conservation');
  END IF;
END $$;

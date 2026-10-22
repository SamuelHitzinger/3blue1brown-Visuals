# Molecular planning

Molecular scenes can be cinematic: real structures with every heavy atom drawn, living crowded surroundings, depth and haze, and molecules that jostle, dock, assemble and change shape. Plan for that quality whenever spatial form, arrangement or motion carries the explanation, and specify it as observable scene requirements.

## Choose the representation for each inference

The plan chooses the representation per inference, not one detail level for the whole topic. In `visualDescription` / `Content needed`, state what the viewer must notice, which representation exposes it, and what context survives each transition.

- **Atomic spacefill (default for named molecules):** the deposited structure with every heavy atom, colored by identity (`colorBy: molecule` or `chain`) so each participant reads as one body. Use when shape, arrangement, contact, enclosure or motion matters.
- **Element coloring (`colorBy: element`):** only when chemistry is the point (which atoms bond, react or carry charge); keep the rest quiet.
- **Coarse forms:** DNA as a rope or chromatin fibre, crowds at low detail, for far views and orientation. Simplification removes competing detail, never identifying shape or connectivity.
- **Cellular bodies:** membranes, vesicles, organelles and long tracks are built from beads and subunits too (bilayer membranes, instanced filament lattices), never as plain smooth shapes where the shot shows them up close.

Name real structures by subject and research their PDB accessions; prepare them with `publish_model` (atomic representation) so identity, chains and parts are grounded before the plan is finished. Never substitute an unrelated protein; anonymous procedural molecules are only for background crowding.

## Stage it like molecular cinema

- **Location before mechanism:** move continuously from where the event happens (cell, nucleus, chromosome or membrane) down to the molecules, then return outward to the consequence.
- **Living context:** the action sits inside an inhabited volume: a dim, desaturated, fogged crowd of molecules all around it, and real cellular structures at wider scales. The focal participants are saturated and sharp, with depth of field separating them.
- **Motion that reads molecular:** gentle constant thermal jitter; participants approach along curving paths, orient, dock and settle; filaments grow subunit by subunit; DNA opens, separates, pairs and exchanges strands as continuous changes. Compress timescales openly rather than inventing mechanisms.
- **One focal event at a time**, framed by a continuous camera move; hold each result long enough to see.
- **Plan each camera interval:** for every shot, state the subject and its physical size, how large it should appear, what fills near, mid and far space (crowd, membrane, track, compartment), and which representation changes happen during the move and what stays continuous across them.
- **Information lives in the molecules:** sequence copying, pairing and matching are shown as molecular events (a polymerase riding the growing strand, strands pairing and separating), never as rows of letters, sequence bands or diagram overlays on top of the molecules.
- **Labels are sparse:** a few words naming the participant or event as it appears, placed beside it. Provenance, accession codes and representation notes stay in metadata or a brief closing credit, never as on-screen disclaimers.

## Interaction

In molecular cinema the narrated animation is the experience. The usual interaction is orbiting the molecular view; add direct manipulation only where moving one participant reveals the point (for example dragging a ligand toward its site), and keep it to one simple gesture unless the user asked for more.

## Accuracy

Molecular claims must match the named structure, connectivity, conformation and source data. Do not invent atomic geometry for named molecules; idealized DNA and anonymous crowd molecules are acceptable and must not be presented as specific structures. Distinguish illustration (timescale compression, idealized paths) from measured trajectories. Describe representations in learner vocabulary, and teach a representation's meaning before relying on it.

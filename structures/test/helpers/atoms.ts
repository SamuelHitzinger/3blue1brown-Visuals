/** Synthetic mmCIF: kinase + DNA + ATP/Mg ligands, a water, hydrogens, altlocs and a second model. */
export const STRUCTURE_CIF = `data_9XYZ
#
_struct.entry_id 9XYZ
_struct.title 'Kinase bound to "ATP" and DNA'
#
loop_
_entity.id
_entity.type
_entity.pdbx_description
1 polymer 'Test kinase'
2 polymer "DNA (5'-D(*CP*G)-3')"
3 non-polymer 'ADENOSINE-5'-TRIPHOSPHATE'
4 non-polymer 'MAGNESIUM ION'
5 water water
#
loop_
_entity_poly.entity_id
_entity_poly.type
_entity_poly.pdbx_seq_one_letter_code
1 'polypeptide(L)'
;MK
;
2 polydeoxyribonucleotide '(DC)(DG)'
#
loop_
_atom_site.group_PDB
_atom_site.id
_atom_site.type_symbol
_atom_site.label_atom_id
_atom_site.label_alt_id
_atom_site.label_comp_id
_atom_site.label_asym_id
_atom_site.label_entity_id
_atom_site.label_seq_id
_atom_site.pdbx_PDB_ins_code
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.Cartn_z
_atom_site.occupancy
_atom_site.auth_seq_id
_atom_site.auth_asym_id
_atom_site.pdbx_PDB_model_num
ATOM 1 N N . MET A 1 1 ? 0 0 0 1 1 A 1
ATOM 2 C CA . MET A 1 1 ? 1 0 0 1 1 A 1
ATOM 3 H H . MET A 1 1 ? 0 1 0 1 1 A 1
ATOM 4 C CB A MET A 1 1 ? 2 0 0 0.3 1 A 1
ATOM 5 C CB B MET A 1 1 ? 2 1 0 0.7 1 A 1
ATOM 6 S SD B MET A 1 1 ? 3 1 0 0.7 1 A 1
ATOM 7 S SD A MET A 1 1 ? 3 0 0 0.3 1 A 1
ATOM 8 N N . LYS A 1 2 ? 4 0 0 ? 2 A 1
ATOM 9 P P . DC B 2 1 ? 0 5 0 1 1 C 1
ATOM 10 O "O5'" . DC B 2 1 ? 1 5 0 1 1 C 1
ATOM 11 C "C1'" . DG B 2 2 ? 2 5 0 1 2 C 1
HETATM 12 P PG . ATP C 3 . ? 0 0 5 1 401 A 1
HETATM 13 MG MG . MG D 4 . ? 1 0 5 1 402 A 1
HETATM 14 O O . HOH E 5 . ? 9 9 9 1 501 A 1
HETATM 15 D D1 . HOH E 5 . ? 9 9 9 1 501 A 1
ATOM 16 N N . MET A 1 1 ? 50 50 50 1 1 A 2
#
`;

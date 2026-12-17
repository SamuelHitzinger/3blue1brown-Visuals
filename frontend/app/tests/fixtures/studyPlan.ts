import type { StudyPlan } from '../../../../shared/study-plan'

// A saved course outline for storage and course tests.
export const studyPlan = (): StudyPlan => ({
  version: 1, title: "Linear algebra", sourceName: "Linear algebra",
  chapters: [
    { id: "chapter-1", title: "Vectors & spaces", segments: [
      { id: "segment-1", title: "Vectors and linear combinations",
        text: "A vector describes a point or direction using coordinates. Add vectors component by component and multiply them by scalars. A linear combination is a weighted sum of vectors. Work through two vectors in the plane to see how their combinations reach other points." },
      { id: "segment-2", title: "Span, independence, and bases",
        text: "The span of a collection of vectors contains all their linear combinations. Vectors are linearly independent when none is redundant. A basis is an independent spanning set. Compare two independent vectors with two vectors on the same line, then use a basis to express a new vector." },
    ] },
    { id: "chapter-2", title: "Matrices", segments: [
      { id: "segment-3", title: "Reading a matrix",
        text: "A matrix is a rectangular array with rows and columns. Its dimensions tell us which operations are possible. Matrix addition and scalar multiplication operate entry by entry. Represent a small system of equations as a matrix and identify its coefficients." },
      { id: "segment-4", title: "Matrix multiplication",
        text: "The entry in row i and column j of AB is the dot product of row i of A and column j of B. The inner dimensions must agree. Multiply two small matrices step by step. Matrix multiplication represents composition of linear maps and generally AB is not equal to BA." },
      { id: "segment-5", title: "Inverses and determinants",
        text: "An inverse reverses an invertible linear transformation. A square matrix is invertible exactly when its determinant is nonzero. The determinant describes signed area or volume scaling. Calculate a two-by-two determinant and connect a zero determinant to a collapsed plane." },
    ] },
    { id: "chapter-3", title: "Linear systems", segments: [
      { id: "segment-6", title: "Gaussian elimination",
        text: "Elementary row operations preserve the solution set of a system. Use a pivot to eliminate entries beneath it, producing row echelon form. Solve a small system through elimination and back substitution. Explain why swapping rows and adding a multiple of one row to another preserve solutions." },
      { id: "segment-7", title: "Rank and the solution space",
        text: "Rank counts independent pivot columns. Free variables parameterize the solutions. Distinguish no solution, a unique solution, and infinitely many solutions by inspecting an augmented matrix. Connect the null space to the homogeneous equation Ax equals zero." },
    ] },
    { id: "chapter-4", title: "Eigenvalues & eigenvectors", segments: [
      { id: "segment-8", title: "Directions that stay the same",
        text: "An eigenvector is a nonzero vector whose direction remains on the same line after a linear transformation. Its eigenvalue is the scale factor. Use a diagonal matrix to visualize two eigenvector directions and connect the picture to Av equals lambda v." },
      { id: "segment-9", title: "Diagonalization",
        text: "A matrix with enough independent eigenvectors can be expressed in an eigenvector basis as a diagonal matrix. Construct the change-of-basis matrix from its eigenvectors. This simplifies repeated transformations and matrix powers. Note that not every matrix can be diagonalized." },
    ] },
  ],
})

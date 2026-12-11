export interface Pagination {
  perPage: number;
  currentPage: number;
  nextPage: number | null;
  totalPages: number;
  totalRecords: number;
}

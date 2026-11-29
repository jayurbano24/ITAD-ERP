export const REPAIR_FLOW_PAGE_SIZE_OPTIONS = [10, 25, 35, 50] as const
export type RepairFlowPageSize = (typeof REPAIR_FLOW_PAGE_SIZE_OPTIONS)[number]
export const DEFAULT_REPAIR_FLOW_PAGE_SIZE: RepairFlowPageSize = 10
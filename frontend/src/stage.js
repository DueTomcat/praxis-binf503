export const stages = ['Request', 'Quotation', 'Design', 'Making', 'Ready'];

export function orderStage(order, maker = false) {
  const state = order.status;
  const index =
    { draft: 0, submitted: 1, quoted: 1, design_review: 2, ready: 3, in_progress: 3, completed: 4 }[state] ??
    0;
  const complete = state === 'completed';
  let title,
    section,
    action,
    attention = false;
  if (order.pendingChange) {
    title = maker ? 'A change needs your review' : 'Your change is with the studio';
    section = 'changes';
    action = maker ? 'Review change' : 'View change';
    attention = maker;
  } else if (state === 'draft') {
    title = order.startedByBusiness
      ? maker
        ? 'Waiting for the customer to confirm'
        : 'Your maker sent a request to confirm'
      : 'Your request is still a draft';
    section = 'brief';
    action = maker ? 'View request' : 'Review request';
    attention = !maker;
  } else if (state === 'submitted') {
    title = maker
      ? 'Send a quotation'
      : order.revision > 1
        ? 'Waiting for a revised quotation'
        : 'Waiting for a quotation';
    section = 'quotations';
    action = maker ? 'Prepare quotation' : 'View request';
    attention = maker;
  } else if (state === 'quoted') {
    title = maker ? 'Waiting for the customer’s decision' : 'Your quotation is ready';
    section = 'quotations';
    action = maker ? 'View quotation' : 'Review quotation';
    attention = !maker;
  } else if (state === 'design_review') {
    const pending = order.designState === 'pending';
    const revision = order.designState === 'changes_requested';
    title = pending
      ? maker
        ? 'Waiting for design approval'
        : 'Your design is ready to review'
      : revision
        ? maker
          ? 'A design revision was requested'
          : 'Your maker is revising the design'
        : maker
          ? 'Send a design preview'
          : 'Your maker is preparing a design';
    attention = maker ? !pending : pending;
    section = 'designs';
    action = pending ? 'Review design' : maker ? 'Upload preview' : 'View design';
  } else if (state === 'ready') {
    title = maker ? 'Ready to start making' : 'Approved and ready to make';
    section = 'production';
    action = maker ? 'Start making' : 'View progress';
    attention = maker;
  } else if (state === 'in_progress') {
    title = maker ? 'In the making' : 'Your order is being made';
    section = 'production';
    action = maker ? 'Update progress' : 'Track progress';
  } else {
    title = 'Your order is complete';
    section = 'production';
    action = 'View finished order';
  }
  return { index, title, section, action, attention, complete, upcoming: state === 'ready' };
}

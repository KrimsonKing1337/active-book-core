import { store } from '@store';
import { mainActions } from '@store/main';

export const sessionId = 'hardware-test';

export const openBook = (id = sessionId) => {
  store.dispatch(mainActions.openBookSession({
    sessionId: id,
    pageIds: [
      'a',
      'b',
      'c',
      'd',
    ],
    initialPage: 'a',
  }));
};

export const targetPage = (page: number) => store.dispatch(mainActions.setPage(page));

export const present = () => {
  const visit = store.getState().main.visit;

  if (!visit) {
    throw new Error('Missing visit');
  }

  store.dispatch(mainActions.setPrimaryCommitted({ visitId: visit.id, committed: true }));
  store.dispatch(mainActions.setShowLoader(false));
  store.dispatch(mainActions.allowPageReveal(visit.id));
  store.dispatch(mainActions.presentPage({ visitId: visit.id, time: performance.now() }));
};

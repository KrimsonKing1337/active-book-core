export const getIsMobile = () => {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
};

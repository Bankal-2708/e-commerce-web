export const requireAdmin = (req, res, next) => {
  if ((req.user?.role || req.user?.userRole) !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required',
    });
  }
  next();
};

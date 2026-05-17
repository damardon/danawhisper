module.exports = {
  hooks: {
    readPackage(pkg) {
      // Allow all native builds
      if (pkg.scripts && pkg.scripts.install) {
        pkg.scripts.preinstall = pkg.scripts.install;
        delete pkg.scripts.install;
      }
      return pkg;
    }
  }
};

// Made with Bob

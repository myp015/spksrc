NAME = $(PKG_NAME)
COOKIE_PREFIX = $(PKG_NAME)-

download:
download-all:
checksum:

ifneq ($(ARCH),)
ARCH_SUFFIX = -$(ARCH)-$(TCVERSION)
ifneq ($(ARCH),noarch)
TC = syno$(ARCH_SUFFIX)
endif
endif

include ../../mk/spksrc.directories.mk
include ../../mk/spksrc.common.mk

ifneq ($(REQUIRE_KERNEL),)
$(error cross-virtual cannot be used when REQUIRE_KERNEL is set)
endif

include ../../mk/spksrc.pre-check.mk
include ../../mk/spksrc.cross-env.mk
include ../../mk/spksrc.depend.mk

INSTALL_TARGET = nop
install: depend
include ../../mk/spksrc.install.mk

plist: install
include ../../mk/spksrc.plist.mk

all: install plist

include ../../mk/spksrc.supported.mk

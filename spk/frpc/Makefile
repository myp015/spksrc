SPK_NAME = frpc
# Version defaults to the latest stable GitHub release (resolved at build
# time). Override on the command line with SPK_VERS=<version> to pin.
RESOLVE_VERSIONS := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))/src/resolve-versions.sh
RESOLVED_VERSIONS := $(shell sh -c '$(RESOLVE_VERSIONS) 2>/dev/null')
LATEST_SPK_VERSION := $(patsubst SPK_VERSION=%,%,$(filter SPK_VERSION=%,$(RESOLVED_VERSIONS)))
SPK_VERS ?= $(LATEST_SPK_VERSION)
SPK_REV = 2
SPK_ICON = src/frpc.png

DEPENDS = cross/frpc

UNSUPPORTED_ARCHS = $(ARMv5_ARCHS)
# not supported by go:
UNSUPPORTED_ARCHS += $(PPC_ARCHS)

MAINTAINER = myp015
MAINTAINER_URL = https://github.com/myp015
DISABLE_GITHUB_MAINTAINER = 1
DESCRIPTION = frp client for exposing local services to the Internet through a remote frp server.
DISPLAY_NAME = frpc
CHANGELOG = "1. Auto-fetch latest version from GitHub (override with SPK_VERS=<version>)."

HOMEPAGE = https://github.com/fatedier/frp
LICENSE = Apache-2.0

SERVICE_SETUP = src/service-setup.sh

STARTABLE = yes
SERVICE_USER = auto
NO_SERVICE_SHORTCUT = yes
DSM_UI_DIR = ui

POST_STRIP_TARGET = frpc_extra_install

include ../../mk/spksrc.spk.mk

.PHONY: frpc_extra_install
frpc_extra_install:
	@install -d -m 755 $(STAGING_DIR)/var
	@install -m 644 src/frpc.toml $(STAGING_DIR)/var/
	@install -d -m 755 $(STAGING_DIR)/ui
	@cp -rf src/ui/* $(STAGING_DIR)/ui/
	@chmod 755 $(STAGING_DIR)/ui/index.cgi

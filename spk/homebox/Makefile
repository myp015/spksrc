SPK_NAME = Homebox
RESOLVE_VERSIONS := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))/src/resolve-versions.sh
RESOLVED_VERSIONS := $(shell sh -c '$(RESOLVE_VERSIONS) 2>/dev/null')
LATEST_SPK_VERSION := $(patsubst SPK_VERSION=%,%,$(filter SPK_VERSION=%,$(RESOLVED_VERSIONS)))
SPK_VERS ?= $(LATEST_SPK_VERSION)
SPK_REV = 1
SPK_ICON = src/homebox.png

UNSUPPORTED_ARCHS = $(ARMv5_ARCHS) $(ARMv7_ARCHS) $(ARMv7L_ARCHS) $(PPC_ARCHS) $(i686_ARCHS)

MAINTAINER = XGHeaven
MAINTAINER_URL = https://github.com/XGHeaven/homebox
DISABLE_GITHUB_MAINTAINER = 1
DISPLAY_NAME = Homebox
DESCRIPTION = 家庭网络工具箱，主要用于组建家庭局域网时的一些调试、检测、压测工具。
HOMEPAGE = https://github.com/XGHeaven/homebox
LICENSE = MIT

STARTABLE = yes
SERVICE_USER = auto
SERVICE_PORT = 3300
ADMIN_PORT = $(SERVICE_PORT)
SERVICE_SETUP = src/service-setup.sh

DSM_UI_DIR = ui
DSM_APP_NAME = SYNO.SDS.Homebox.Application

COPY_TARGET = homebox_copy
STRIP_TARGET = nop

include ../../mk/spksrc.spk.mk

ifneq ($(filter $(ARCH),$(x64_ARCHS) x64 x86_64),)
HOMEBOX_ARCH = linux-amd64-musl
else ifneq ($(filter $(ARCH),$(ARMv8_ARCHS) aarch64),)
HOMEBOX_ARCH = linux-arm64-musl
else
HOMEBOX_ARCH = linux-amd64-musl
endif

HOMEBOX_TAR = $(DISTRIB_DIR)/homebox-$(SPK_VERS)-$(HOMEBOX_ARCH).tar.gz
HOMEBOX_URL = https://github.com/XGHeaven/homebox/releases/download/v$(SPK_VERS)/homebox-$(HOMEBOX_ARCH).tar.gz

.PHONY: homebox_copy
homebox_copy:
	@install -d -m 755 $(STAGING_DIR)/bin $(STAGING_DIR)/ui $(DISTRIB_DIR) $(WORK_DIR)/homebox-bin
	@if [ ! -f "$(HOMEBOX_TAR)" ]; then \
		$(MSG) "- Download $(HOMEBOX_URL)"; \
		curl -fsSL --retry 3 --retry-delay 1 "$(HOMEBOX_URL)" -o "$(HOMEBOX_TAR).tmp" && mv "$(HOMEBOX_TAR).tmp" "$(HOMEBOX_TAR)"; \
	fi
	@tar -xzf "$(HOMEBOX_TAR)" -C "$(WORK_DIR)/homebox-bin"
	@install -m 755 "$(WORK_DIR)/homebox-bin/homebox-$(HOMEBOX_ARCH)" "$(STAGING_DIR)/bin/homebox"
	@cp -rf src/ui/* "$(STAGING_DIR)/ui/"

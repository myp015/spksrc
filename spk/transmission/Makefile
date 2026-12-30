SPK_NAME = transmission
SPK_VERS = 4.1.5
SPK_REV = 34
SPK_ICON = src/transmission.png

DEPENDS = cross/transmission

REQUIRED_MIN_DSM = 7.0

MAINTAINER = myp015
MAINTAINER_URL = https://github.com/myp015
DISABLE_GITHUB_MAINTAINER = 1
DESCRIPTION = Transmission is an easy and fast BitTorrent client. You can control it remotely with its web interface or dedicated applications.
DESCRIPTION_FRE = Transmission est un client BitTorrent simple et rapide. Vous pouvez le contrôler à distance grâce à son interface web ou des applications dédiées.
DESCRIPTION_SPN = Transmission es un cliente BitTorrent simple y rápido. Puedes controlarlo remotamente mediante su interfaz web o alguna aplicación dedicada.
STARTABLE = yes
DISPLAY_NAME = Transmission
CHANGELOG = "Update Transmission to 4.1.5 and bundle Transmission Web Control v1.6.1."

HOMEPAGE = https://transmissionbt.com
LICENSE  = GPLv2/GPLv3

WIZARDS_DIR = src/wizard/

SERVICE_USER = auto
SERVICE_WIZARD_SHARENAME = wizard_shared_folder_name
SERVICE_SETUP = src/service-setup.sh
SERVICE_PORT = 9091
SERVICE_PORT_TITLE = Transmission Web UI

# Admin link for in DSM UI
ADMIN_PORT = $(SERVICE_PORT)

POST_STRIP_TARGET = transmission_extra_install

include ../../mk/spksrc.spk.mk

TWC_TAG = v1.6.1-update1
TWC_TAR = $(DISTRIB_DIR)/transmission-web-control-$(TWC_TAG).tar.gz
TWC_URL = https://github.com/ronggang/transmission-web-control/archive/refs/tags/$(TWC_TAG).tar.gz

.PHONY: transmission_extra_install
transmission_extra_install:
	install -m 755 -d $(STAGING_DIR)/var
	install -m 644 src/settings.json $(STAGING_DIR)/var/settings.json
	@install -m 755 -d $(DISTRIB_DIR) $(WORK_DIR)/twc
	@if [ ! -f "$(TWC_TAR)" ]; then \
		$(MSG) "- Download $(TWC_URL)"; \
		curl -fsSL --retry 3 --retry-delay 1 "$(TWC_URL)" -o "$(TWC_TAR).tmp" && mv "$(TWC_TAR).tmp" "$(TWC_TAR)"; \
	fi
	@tar -xzf "$(TWC_TAR)" -C "$(WORK_DIR)/twc"
	@WEB_DIR="$(STAGING_DIR)/share/transmission/public_html"; \
	if [ ! -d "$$WEB_DIR" ] && [ -d "$(STAGING_DIR)/share/transmission/web" ]; then \
		WEB_DIR="$(STAGING_DIR)/share/transmission/web"; \
	fi; \
	install -m 755 -d "$$WEB_DIR"; \
	if [ -f "$$WEB_DIR/index.html" ] && [ ! -f "$$WEB_DIR/index.original.html" ]; then \
		cp -f "$$WEB_DIR/index.html" "$$WEB_DIR/index.original.html"; \
	fi; \
	cp -rf "$(WORK_DIR)/twc"/transmission-web-control-*/src/* "$$WEB_DIR/"

<?php
/* Copyright (C) 2026 Air MKG
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * Module InboxQuickAssign : sur la ligne « Attribué à » d'un mail lu dans Inbox (Thersane), une pastille par
 * personne de la boîte ; un clic attribue, un second clic retire. Branché par les module_parts « inboxjs » et
 * « inboxcss » documentés par Inbox (doc/dev/extend-application.md) : aucun fichier d'Inbox n'est modifié, le
 * module survit aux mises à jour d'Inbox.
 */

include_once DOL_DOCUMENT_ROOT.'/core/modules/DolibarrModules.class.php';

class modInboxQuickAssign extends DolibarrModules
{
	public function __construct($db)
	{
		$this->db = $db;

		$this->numero = 500570;
		$this->rights_class = 'inboxquickassign';
		$this->family = 'interface';
		$this->module_position = '90';
		$this->name = preg_replace('/^mod/i', '', get_class($this));
		$this->description = "Inbox : pastilles des personnes de la boîte pour attribuer un mail en un clic";
		$this->editor_name = 'Air MKG';
		$this->version = '1.0.0';
		$this->const_name = 'MAIN_MODULE_'.strtoupper($this->name);
		$this->picto = 'user';

		// Fichiers chargés par la page de l'application Inbox, après les siens (Dolibarr.tools.inbox prêt)
		$this->module_parts = array(
			'inboxjs' => array('/inboxquickassign/js/inboxquickassign.js'),
			'inboxcss' => array('/inboxquickassign/css/inboxquickassign.css'),
		);

		$this->dirs = array();
		$this->config_page_url = array();
		$this->depends = array('modInbox');
		$this->requiredby = array();
		$this->langfiles = array();
		$this->phpmin = array(7, 4);
		$this->need_dolibarr_version = array(17, 0);

		$this->const = array();
		$this->rights = array();
		$this->menu = array();
	}

	public function init($options = '')
	{
		return $this->_init(array(), $options);
	}

	public function remove($options = '')
	{
		return $this->_remove(array(), $options);
	}
}

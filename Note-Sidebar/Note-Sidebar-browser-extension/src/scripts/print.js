//================================================
/*

Note Sidebar
Simple note sidebar which can be used to write a note, record thoughts, to-do list, meeting notes, etc.
Copyright (C) 2026 Stefan vd
www.stefanvd.net

This program is free software; you can redistribute it and/or
modify it under the terms of the GNU General Public License
as published by the Free Software Foundation; either version 2
of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program; if not, write to the Free Software
Foundation, Inc., 51 Franklin Street, Fifth Floor, Boston, MA  02110-1301, USA.


To view a copy of this license, visit http://creativecommons.org/licenses/GPL/2.0/

*/
//================================================

var printContent;
var printError;
var printNow;
var printPageTitle;
var printHasStarted = false;

var allowedPrintElements = [
	"a", "b", "strong", "i", "em", "u", "s", "strike", "p", "br", "div", "span",
	"h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "code",
	"table", "thead", "tbody", "tfoot", "tr", "th", "td", "hr", "font"
];
var droppedPrintElements = [
	"script", "style", "iframe", "object", "embed", "svg", "math", "template", "link", "meta",
	"input", "button", "select", "textarea", "audio", "video", "source", "track", "canvas", "form"
];

function copySanitizedChildren(sourceNode, targetNode){
	sourceNode.childNodes.forEach(function(childNode){
		var cleanChild = sanitizePrintNode(childNode);
		if(cleanChild){
			targetNode.appendChild(cleanChild);
		}
	});
}

function sanitizePrintNode(node){
	if(node.nodeType === Node.TEXT_NODE){
		return document.createTextNode(node.nodeValue);
	}
	if(node.nodeType !== Node.ELEMENT_NODE || node.namespaceURI !== "http://www.w3.org/1999/xhtml"){
		return null;
	}

	var tagName = node.tagName.toLowerCase();
	if(droppedPrintElements.indexOf(tagName) !== -1){
		return null;
	}
	if(allowedPrintElements.indexOf(tagName) === -1){
		var fragment = document.createDocumentFragment();
		copySanitizedChildren(node, fragment);
		return fragment;
	}

	var cleanElement = document.createElement(tagName);
	copySanitizedChildren(node, cleanElement);
	return cleanElement;
}

function sanitizeRichText(html){
	var parsedDocument = new DOMParser().parseFromString(html, "text/html");
	var fragment = document.createDocumentFragment();
	copySanitizedChildren(parsedDocument.body, fragment);
	return fragment;
}

function getPrintJobId(){
	var parameters = new URLSearchParams(window.location.search);
	return parameters.get("job");
}

function storageGet(storageArea, key, callback){
	try{
		storageArea.get(key, function(items){
			if(chrome.runtime.lastError){
				callback(null);
				return;
			}
			callback(items ? items[key] : null);
		});
	}catch(error){
		callback(null);
	}
}

function readPrintJob(jobId, callback){
	if(chrome.storage.session){
		storageGet(chrome.storage.session, jobId, function(printJob){
			if(printJob){
				callback(printJob);
				return;
			}
			storageGet(chrome.storage.local, jobId, callback);
		});
	}else{
		storageGet(chrome.storage.local, jobId, callback);
	}
}

function cleanupPrintJob(jobId){
	var noop = function(){};
	if(chrome.storage.session){
		chrome.storage.session.remove(jobId, noop);
	}
	chrome.storage.local.remove(jobId, noop);
}

function showPrintError(){
	var message = chrome.i18n.getMessage("printempty") || "Nothing to print. Close this tab and try printing from Note Sidebar again.";
	printError.textContent = message;
	printError.hidden = false;
	printContent.hidden = true;
	printNow.hidden = true;
}

function renderPrintJob(printJob){
	var extensionName = chrome.i18n.getMessage("name") || "Note Sidebar";
	document.title = printJob.title || extensionName;
	printPageTitle.textContent = document.title;

	if(printJob.format === "rich"){
		printContent.classList.add("rich-text");
		printContent.appendChild(sanitizeRichText(printJob.content));
	}else{
		printContent.classList.add("plain-text");
		printContent.textContent = printJob.content;
	}
}

function startPrinting(){
	if(printHasStarted){ return; }
	printHasStarted = true;
	window.print();
}

document.addEventListener("DOMContentLoaded", function(){
	printContent = document.getElementById("print-content");
	printError = document.getElementById("print-error");
	printNow = document.getElementById("print-now");
	printPageTitle = document.getElementById("print-page-title");

	var printLabel = chrome.i18n.getMessage("titelprint");
	if(printLabel){
		printNow.textContent = printLabel;
	}
	printNow.addEventListener("click", function(){
		window.print();
	});

	var jobId = getPrintJobId();
	if(!jobId){
		showPrintError();
		return;
	}

	readPrintJob(jobId, function(printJob){
		cleanupPrintJob(jobId);
		if(!printJob || typeof printJob.content !== "string"){
			showPrintError();
			return;
		}

		renderPrintJob(printJob);
		window.setTimeout(startPrinting, 0);
	});
}, false);

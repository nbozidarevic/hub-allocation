#include <cstdlib>
#include <cstdio>
#include <iostream>
#include <cmath>
#include <ctime>
#include <utility>
#include <vector>
#include <stack>
#include <set>
#include <cfloat>

using namespace std;

struct hromozom {
	int* niz;
	double cena;
};

struct pos {
	double x, y;
};


int n, p, k, bits;
double cc, tc, dc;
pos* cvorovi;
vector<hromozom> populacija;
int pop = 64;
int gen = 500;
double discount = 0.5;
double w[100][100];

double min(double a, double b) {
	return (a<b) ? a : b;
}

double dist(pos a, pos b) {
	return sqrt( (a.x-b.x)*(a.x-b.x) + (a.y-b.y)*(a.y-b.y) );
}

void randomPerm(int* niz, int n) {
	for (int i = 0; i < n; i++) {
		niz[i] = i;
	}

	for (int i = n-1; i > 0; i--) {
		int j = rand() % (i+1);
		swap(niz[i], niz[j]);
	}
}

void outputNiz(int* niz, double cena) {
	for (int j = 0; j < n; j++) {
			cout << niz[j] << " ";
		}

	cout << "| ";

	for (int j = 0; j < n-p; j++) {
		for (int jj = 0; jj < p; jj++) {
			cout << niz[n+j*p+jj] << " ";
		}

		if (j != n-p-1) {
			cout << "| ";
		}	
	}

	cout << ":: " << cena;

	cout << endl;
}

void calcCost(hromozom &h) {
	set<int> hubs;

	for (int i = 0; i < p; i++) {
		hubs.insert(h.niz[i]);
	}

	int ptr = 0;

	vector< vector<int> > graf;

	for (int i = 0; i < n; i++) {
		
		if (hubs.find(i) != hubs.end()) {
			vector<int> v;

			for (int j = 0; j < k; j++) {
				v.push_back(i);
			}

			graf.push_back(v);
		} else {
			vector<int> v;

			for (set<int>::iterator j = hubs.begin(); j != hubs.end(); ++j) {
				v.push_back(*j);

			}

			for (int ka = 0; ka < p; ka++) {
				for (int kk = ka+1; kk < p; kk++) {

					if (dist(cvorovi[v[kk]], cvorovi[i]) < dist(cvorovi[v[ka]], cvorovi[i])) {
						swap(v[ka], v[kk]);
					}
				}
			}

			vector<int> vv;

			for (int j = 0; j < k; j++) {
				vv.push_back(v[h.niz[n + ptr*p + j]]);
			}

			graf.push_back(vv);

			ptr++;
		}
	}

	h.cena = 0;

	for (int i = 0; i < n; i++) {
		for (int j = 0; j < n; j++) {
			double ijCena = DBL_MAX;

			for (int ia = 0; ia < k; ia++) {
				for (int ja = 0; ja < k; ja++) {
					ijCena = min(ijCena,  w[i][j] * cc * dist(cvorovi[i], cvorovi[graf[i][ia]])
										+ w[i][j] * tc * dist(cvorovi[graf[i][ia]], cvorovi[graf[j][ja]])
										+ w[i][j] * dc * dist(cvorovi[graf[j][ja]], cvorovi[j]));
				}	
			}

			if (ijCena != DBL_MAX) {
				h.cena += ijCena;	
			}
			
		}
	}
}

bool cmp(hromozom a, hromozom b) {
	return a.cena < b.cena;
}

void fixRange(int* niza, int* nizb, int len) {
	stack<int> stacka, stackb;

	for (int i = 0; i < len; i++) {
		for (int j = 0; j < i; j++) {
			if (niza[i] == niza[j]) {
				stacka.push(i);
			}

			if (nizb[i] == nizb[j]) {
				stackb.push(i);
			}
		}
	}

	while (!stacka.empty()) {
		swap(niza[stacka.top()], nizb[stackb.top()]);
		stacka.pop();
		stackb.pop();
	}
}

void fix(int* niza, int* nizb, int pos) {
	if (pos < n) {
		fixRange(niza, nizb, n);
	} else {
		fixRange(niza+((pos-n)/p)*p+n,nizb+((pos-n)/p)*p+n, p);
	}
}

void crossover(hromozom a, hromozom b) {
	hromozom a1, b1;
	a1.niz = (int*)malloc(bits*sizeof(int));
	b1.niz = (int*)malloc(bits*sizeof(int));

	int x = rand() % (bits-1) + 1;

	for (int i = 0; i < bits; i++) {
		if (i < x) {
			a1.niz[i] = a.niz[i];
			b1.niz[i] = b.niz[i];
		} else {
			a1.niz[i] = b.niz[i];
			b1.niz[i] = a.niz[i];
		}
	}

	fix(a1.niz, b1.niz, x);

	calcCost(a1);
	calcCost(b1);

	populacija.push_back(a1);
	populacija.push_back(b1);
}

int main()
{
	srand(time(0));

	cin >> n >> p >> k;

	double t;

	cin >> cc >> tc >> dc;

	cvorovi = (pos*)malloc(n*sizeof(pos));

	for (int i = 0; i < n; i++) {
		cin >> cvorovi[i].x >> cvorovi[i].y;
		cvorovi[i].x /= 1000.0;
		cvorovi[i].y /= 1000.0;
	}

	for (int i = 0; i < n; i++) {
		for (int j = 0; j < n; j++) {
			cin >> w[i][j];
		}
	}

	bits = n + (n-p)*p;

	// Init population

	cout << "Pocetna populacija:\n";

	for (int i = 0; i < pop; i++) {


		hromozom h;
		populacija.push_back(h);

		populacija[i].niz = (int*)malloc(bits*sizeof(int));

		randomPerm(populacija[i].niz, n);

		for (int j = 0; j < n-p; j++) {
			randomPerm(populacija[i].niz + n + j*p, p);
		}

		calcCost(populacija[i]);

		// Output

		cout << "\t";

		outputNiz(populacija[i].niz, populacija[i].cena);
	}

	// GA

	for (int i = 1; i < gen; i++) {
		cout << i+1 << ". generacija" <<  endl;

		sort(populacija.begin(), populacija.end(), cmp);

		populacija.resize(pop/2);

		while (populacija.size() != pop) {
			int a = rand() % (pop/2);
			int b = rand() % (pop/2);

			if (a == b) continue;

			crossover(populacija[a], populacija[b]);
		}

		// TODO Mutation

		for (int j = 0; j < pop*bits*0.05; j++) {
			int a = rand() % pop;
			int b = rand() % bits;
			int c;

			if (a < 2) {
				continue;
			}

			if (b < n) {
				c = rand() % n;
			} else {
				c = rand() % p + ((b-n)/p)*p+n;
			}

			swap(populacija[a].niz[b], populacija[a].niz[c]);
		}

		for (int j = 0; j < populacija.size(); j++) {
			calcCost(populacija[j]);
		}

		sort(populacija.begin(), populacija.end(), cmp);
	}

	printf("Resenje: %.2lf\n", populacija[0].cena);
	outputNiz(populacija[0].niz, 0);

	return 0;
}